var crypto = require("crypto");
var SteamAppTicket = require("steam-appticket");
var protobuf = require("protobufjs");
var false_socket = {
	emit: function (a, b) {
		if (Dev && !server.shutdown) {
			console.log([a, b]);
		}
	},
	total_calls: 0,
	calls: [],
};
var current_socket = false_socket;
var call_modifier = 1;
var ls_method = "";
var server_start = new Date();

var timers = {
	pinkgoo: false,
	snowman: false,
	wabbit: false,
	hardcore: new Date(),
	hide_and_seek: false,
	cyberland: new Date(),
};
var npcs = {};
var signups = {};
var hide_and_seek = {};
var stats = {
	kills: {},
};
var edges = {
	next_goldenbat: 80000,
	next_cutebee: 480000,
	next_goldenbot: 100000,
	next_manyeye: 15000,
	next_mimic: 12000,
	next_paledino: 30000,
};
var NPC_prefix = "NPC0000000000000000NPC";

function sprocess_game_data(apply_events) {
	Object.assign(events, G.event_flags);
	for (var name in G.items) {
		var def = G.items[name];
		def.igrade = calculate_item_grade(def);
		if (!def.igrade) {
			def.igrace = 1;
		} else if (def.igrade == 1) {
			def.igrace = -1;
		} else if (def.igrade == 2) {
			def.igrace = -2;
		}

		def.a = 0;

		if (def.compound) {
			var u_v = calculate_item_value({ name: name, level: 3 + (def.edge || 0) });
			def.a = parseInt(round(u_v / 5000000));
		} else if (def.upgrade) {
			var u_v = calculate_item_value({ name: name, level: 7 + (def.edge || 0) });
			def.a = parseInt(round(u_v / 5000000));
		} else {
			var u_v = calculate_item_value({ name: name });
			def.a = parseInt(round(u_v / 5000000));
		}
		if (def.event) {
			def.a = 2;
		}
		if (def.rare) {
			def.a = 12;
		}
	}
	G.items.lostearring.igrade = 2;
	if (gameplay == "test") {
		test_logic();
	}
	if (gameplay == "hardcore") {
		hardcore_logic();
		for (var m in D.drops.monsters) {
			for (var i = 0; i < D.drops.monsters[m].length; i++) {
				D.drops.monsters[m][i][0] *= 200;
				if (D.drops.monsters[m][i][0] < 0.0001) {
					D.drops.monsters[m][i][0] *= 12.0;
				}
				D.drops.monsters[m][i][0] = min(1, D.drops.monsters[m][i][0]);
			}

			D.drops.monsters[m].push([1.0 / 100, "glitch"]);
			D.drops.monsters[m].push([1.0 / 100, "glitch"]);
			D.drops.monsters[m].push([1.0 / 1000, "glitch"]);
		}
		for (var n in D.drops) {
			// The anniversary kiss is a fixed-odds cosmetic roll, not a farming reward.
			if (!is_array(D.drops[n]) || n.endsWith("_bonus") || n === "anniversary_kiss") {
				continue;
			}
			var total = 0;
			for (var i = 0; i < D.drops[n].length; i++) {
				total += D.drops[n][i][0];
			}
			for (var i = 0; i < D.drops[n].length; i++) {
				if (D.drops[n][i][0] < 0.001) {
					D.drops[n][i][0] *= 200;
				}

				if (D.drops[n][i][0] * 3 < total / D.drops[n].length) {
					D.drops[n][i][0] *= 12.0;
				} else if (D.drops[n][i][0] * 1.5 < total / D.drops[n].length) {
					D.drops[n][i][0] *= 3.0;
				} else if (D.drops[n][i][0] / 3 > total / D.drops[n].length) {
					D.drops[n][i][0] /= 12.0;
				} else if (D.drops[n][i][0] / 1.5 > total / D.drops[n].length) {
					D.drops[n][i][0] /= 3.0;
				}
			}
		}
		for (var mname in G.maps) {
			if (!D.drops.maps[mname]) {
				D.drops.maps[mname] = [];
			}

			for (var i = 0; i < D.drops.maps[mname].length; i++) {
				D.drops.maps[mname][i][0] *= 200;
				D.drops.maps[mname][i][0] = min(1, D.drops.maps[mname][i][0]);
			}

			D.drops.maps[mname].push([1.0 / 1200, "gem0"]);
		}
		D.drops.gem0.push([0.5, "candycane"]);
		D.drops.gem0.push([0.05, "basketofeggs"]);
		D.drops.monsters.iceroamer.push([0.1, "open", "statbelt"]);
		D.drops.monsters.arcticbee.push([0.00001, "fclaw"]);
		D.drops.monsters.minimush.push([0.00001, "throwingstars"]);
		D.drops.monsters.squig.push([0.000008, "glitch"]);
		D.drops.monsters.bbpompom.push([0.00008, "glitch"]);
		D.drops.monsters.croc.push([0.000008, "glitch"]);
		D.drops.monsters.mole.push([0.002, "gemfragment"]);
		D.drops.monsters.mole.push([0.002, "gemfragment"]);
		D.drops.maps.mansion.push([0.001, "lostearring"]);
		D.drops.maps.mansion.push([0.001, "lostearring"]);
		D.drops.monsters.croc.push([1, "seashell"]);
		D.drops.monsters.croc.push([1, "seashell"]);
		D.drops.maps.global = [];
		D.monster_gold.bat *= 50;
		D.monster_gold.bbpompom *= 75;
		D.monster_gold.ghost *= 50;
	}
	D.craftmap = {};
	for (var name in G.craft) {
		var items = [];
		G.craft[name].items.forEach(function (x) {
			var name = x[1];
			if (x[2]) {
				name += "+" + x[2];
			}
			items.push(name);
		});
		items.sort();
		var key = items.join(",");
		D.craftmap[key] = name;
	}
	process_game_data();
	for (var name in G.monsters) {
		stats.kills[name] = stats.kills[name] || 0;
	}
	D.base_gold = {};
	for (var mname in G.maps) {
		var map = G.maps[mname];
		(map.monsters || []).forEach(function (pack) {
			var def = G.monsters[pack.type];
			var drop_value = 0;
			var map_value = 0;
			var global_value = 0;
			var hp_mult = def.hp / 1000.0;
			// #BETTER IDEA#
			// track damage done + dps utilisation / pack fullness - calculate gold based on that
			// /1400.0 /40.000 /14000.0 originally
			// 0.0624 is the original modifier
			pack.gold =
				def.hp *
					(0.0782 +
						max(def.charge - 40, 0) / 1900.0 +
						((1 - dps_multiplier(def.attack + (def.apiercing || 0) / 2 + (def.rpiercing || 0) / 2)) * 1000) / 120000.0 +
						min(
							(1 - damage_multiplier(def.armor || 0)) * 1000 + (def.evasion || 0) * 10 + (def.avoidance || 0) * 10,
							(1 - damage_multiplier(def.resistance || 0)) * 1000 +
								(def.reflection || 0) * 25 +
								(def.avoidance || 0) * 10,
						) /
							12000.0) -
				def.xp * 0.0172;
			if ((map.pvp || map.safe_pvp) && !is_pvp) {
				pack.gold *= 2;
			}
			drop_value = calculate_xvalue(D.drops.monsters[pack.type] || []);
			map_value = calculate_xvalue(D.drops.maps[mname] || [], undefined, undefined, hp_mult);
			global_value = calculate_xvalue(D.drops.maps.global || [], undefined, undefined, hp_mult);
			pack.gold = pack.gold - map_value / 1.002 - drop_value * 1.002; // Originally 1.2

			if (def.hp <= 2000 && pack.gold < def.hp * 0.0482) {
				pack.gold = def.hp * 0.0482;
			} else if (pack.gold < def.hp * 0.02808) {
				pack.gold = def.hp * 0.02808;
			}

			//if(def.hp<2000 && pack.gold<def.hp*0.05) pack.gold=def.hp*0.05;
			//else if(pack.gold<def.hp*0.03) pack.gold=def.hp*0.03;

			//if(def.hp<=300) pack.gold*=2;
			//else if(def.hp<=600) pack.gold*=1.5;
			//else if(def.hp<=1000) pack.gold*=1.25;

			if (def.hp <= 300) {
				pack.gold *= 1.7501;
			} else if (def.hp <= 600) {
				pack.gold *= 1.401;
			} else if (def.hp <= 1000) {
				pack.gold *= 1.2501;
			}

			// if((pack.gold/def.hp)>0.08 && def.hp>900) pack.gold*=0.7;

			// if(def.hp>=50000) pack.gold*=0.90; // better dps utilisation - don't punish this

			pack.gold *= def.difficulty || 1;
			pack.gold = parseInt(ceil(pack.gold)) || 0;
			if (def.stationary || def.xp < 0) {
				pack.gold = D.monster_gold[pack.type] || 0;
			}
			D.base_gold[pack.type] = D.base_gold[pack.type] || {};
			D.base_gold[pack.type][mname] = pack.gold;
			console.log(
				mname +
					" " +
					pack.type +
					" gold: " +
					pack.gold +
					"[" +
					parseInt(drop_value) +
					"," +
					parseInt(map_value) +
					"] gold/hp: " +
					pack.gold / def.hp +
					" total%: " +
					(pack.gold + drop_value + map_value) / def.hp,
			);
		});
	}
	for (var sname in G.sets) {
		var set = G.sets[sname];
		for (var i = 2; i <= set.items.length; i++) {
			set[i] = set[i] || {};
			for (var prop in set[i - 1]) {
				if (set[i][prop]) {
					set[i][prop] += set[i - 1][prop];
				} else {
					set[i][prop] = set[i - 1][prop];
				}
			}
		}
	}
	if (is_pvp) {
		D.drops.maps.global_static.push([1.0 / ((gameplay == "hardcore" && 1000) || 100000), "pvptoken"]);
	}

	// Hardcore clears global drops and changes respawns above; apply its seasons afterwards, as before.
	if (gameplay == "hardcore") apply_events({ drops: D.drops, monsters: G.monsters }, G.event_flags, gameplay);
}

function calculate_xvalue(arr, rec, divide, mult) {
	var value = 0;
	var total = 0;
	// console.log(arr);
	arr.forEach(function (drop) {
		total += drop[0];
	});
	if (!mult) {
		mult = 1;
	}
	if (!divide) {
		total = 1;
	} else {
		mult = 1;
	}
	arr.forEach(function (drop) {
		if (drop[1] == "open") {
			value += min(1, (drop[0] * mult) / total) * calculate_xvalue(D.drops[drop[2]], 1, 1, mult);
		} else if (drop[1] == "shells") {
			value += min(1, (drop[0] * mult) / total) * drop[2] * G.multipliers.shells_to_gold;
		} else if (drop[1] == "empty") {
		} else if (drop[1] == "gold") {
			value += drop[2] * min(1, (drop[0] * mult) / total);
		} else {
			//console.log(drop[1]);
			var def = G.items[drop[1]];
			var q = drop[2] || 1;
			var g = def.g;
			var avalue = def.g;
			if (def.e && !rec) {
				var suffix = "";
				if (def.upgrade || def.compound) {
					suffix = "0";
				}
				avalue = calculate_xvalue(D.drops[drop[1] + suffix], 1, 1, mult) / def.e;
				// console.log(drop[1]+" value: "+g+" actual: "+avalue);
			}
			value += (q * min(1, (drop[0] * mult) / total) * (g + avalue)) / 2;
		}
		if (!value) {
			console.log(drop);
		}
	});
	return value;
}

function trade_price(value) {
	if (typeof value === "string" && /^\d+$/.test(value.trim())) value = Number(value.trim());
	return Number.isSafeInteger(value) && value >= 1 && value <= 99999999999 ? value : null;
}

function add_to_trade_history(player, event, name, item, price, received) {
	if (!player.p.trade_history) {
		player.p.trade_history = [];
	}
	var last = player.p.trade_history[player.p.trade_history.length - 1];
	if (
		!received &&
		last &&
		last[0] == event &&
		last[1] == name &&
		last[2].name == item.name &&
		last[2].level == item.level
	) {
		last[2].q = (last[2].q || 1) + (item.q || 1);
		last[3] += price;
		return;
	}
	if (player.p.trade_history.length >= 40) {
		player.p.trade_history.shift();
	}
	// A swap records both sides: [event, name, given, 0, received]
	player.p.trade_history.push(received ? [event, name, item, price, received] : [event, name, item, price]);
}

function add_to_history(player, event) {
	if (!player.p.history) {
		player.p.history = [];
	}
	if (player.p.history.length >= 400) {
		player.p.history.shift();
	}
	player.p.history.push(event);
}

function is_free(player) {
	if (player.bot || player.p.free || player.s.licenced || player.role == "gm") {
		return true;
	}
	return false;
}

function is_player_allowed(player) {
	if (gameplay == "hardcore") {
		//if(player.type=="mage" || player.type=="priest") return false;
		//if(player.type=="rogue") return false;
	}
	var socket = player.socket;
	var characters = 0;
	var ips = 0;
	var ipx = player.ipx || 1;
	var auths = 0;
	if (player.temp_auth || player.auth_id) {
		ipx = 12;
	}
	if (is_free(player) || (player.stones && 0)) {
		return true;
	}
	if (player.type == "merchant") {
		for (var id in players) {
			if ((players[id].stones && 0) || id == player.socket.id || is_free(player)) {
				continue;
			}
			if (players[id].owner == player.owner && players[id].type == "merchant") {
				return false;
			}
		}
		return true;
	}
	for (var id in players) {
		if ((players[id].stones && 0) || is_free(players[id]) || players[id].type == "merchant") {
			continue;
		} // was requested [28/10/16]
		if (players[id].owner == player.owner) {
			characters++;
		}
		if (players[id].name == player.name && player != players[id]) {
			return false;
		} // "hardcore"
		if (get_limit_identity(players[id]) == get_limit_identity(player)) {
			ips++;
		}
		if (player.auth_id && players[id].auth_id == player.auth_id) {
			auths++;
		}
		if (auths > options.character_limit) {
			return false;
		}
		if (characters > options.character_limit) {
			return false;
		}
		if (ips > options.ip_limit * ipx) {
			return false;
		}
	}
	return true;
}

function rip(player) {
	player.hp = 0;
	player.rip = true;
	player.rip_time = new Date();
	if (typeof cave_fallen === "function") cave_fallen(player);
	player.moving = false;
	player.abs = true;
	if (player.party) {
		send_party_update(player.party);
	}
}

function notify_friends_emit(data) {
	data.list.forEach(function (name) {
		var player = players[name_to_id[name]];
		if (!player) {
			return;
		}
		player.socket.emit("online", { name: data.name, server: data.server });
	});
}

function check_player(player) {
	// to check players in setTimeout's
	if (!player || !player.socket || player.dc || !players[player.socket.id]) {
		return false;
	}
	return true;
}

function is_invis(player) {
	if (player.s && (player.s.invis || player.s.ethereal)) {
		return true;
	}
	return false;
}

function is_invinc(player) {
	if (player.s && (player.s.invis || player.s.ethereal || player.s.invincible)) {
		return true;
	}
	return false;
}

function is_in_pvp(player, allow_safe) {
	if (G.maps[player.map]?.generated) return false;
	if (allow_safe && G.maps[player.map].safe) {
		return false;
	}
	if (is_pvp || G.maps[player.map].pvp) {
		return true;
	}
	return false;
}

function is_map_pvp(map, allow_safe) {
	if (G.maps[map]?.generated) return false;
	if (allow_safe && G.maps[map].safe) {
		return false;
	}
	if (is_pvp || G.maps[map].pvp) {
		return true;
	}
	return false;
}

function is_same(player1, player2, party) {
	if (player1.name == player2.name) {
		return true;
	}
	if ((player1.owner && player1.owner == player2.owner) || (!Dev && get_ip_server(player1) == get_ip_server(player2))) {
		return true;
	}
	if (party == 3 && !is_in_pvp(player1)) {
		return true;
	}
	if (party && player1.s && player1.s.coop && player2.s && player2.s.coop && player1.s.coop.id == player2.s.coop.id) {
		return true;
	} // previously party==2 [08/05/21]
	if (party && player1.party && player1.party == player2.party) {
		return true;
	}
	if (party && player1.team && player1.team == player2.team) {
		return true;
	}
	return false;
}

function decay_s(player, ms) {
	for (var name in player.s || {}) {
		if (name == "anniversary_visit") continue; // This invitation ends at the round's wall-clock deadline.
		if (G.conditions[name] && G.conditions[name].debuff) {
			continue;
		}
		if (player.s[name].ms < 60000 || player.s[name].citizens) {
			if (player.s[name].citizens) {
				for (var p in player.s[name]) {
					if (p != "ms" && is_number(player.s[name][p])) {
						player.s[name][p] = round(player.s[name][p] / 4.0);
					}
				}
			}
			player.s[name].ms -= ms;
		}
	}
}

function reset_player(player, soft) {
	if (!player.p.hardcore) {
		player.p = { hardcore: true, dt: {} };
		player.max_stats = { monsters: {} };
		player.monster_stats_dirty = true; // the kill tallies just changed wholesale
	}
	player.xp = 0;
	if (soft) {
		// player.level=max(1,player.level-20);
	} else {
		player.level = 1;
		player.xp = 0;
		player.s = {};
		player.slots = {};
		player.items = [{ name: "computer" }, { name: "tracker" }];
		player.gold = 0;
		if (P[player.real_id] && gameplay != "test") {
			for (var p in P[player.real_id]) {
				player[p] = P[player.real_id][p];
			}
			P[player.real_id] = null;
		}
	}
}

function save_player(player) {
	P[player.real_id] = {
		level: player.level,
		xp: player.xp,
		slots: player.slots,
		items: player.items,
		gold: player.gold,
		x: player.x,
		y: player.y,
		map: player.map,
		in: player.in,
		rip: player.rip,
		kills: player.kills,
		p: player.p,
		name: player.name,
		auth_id: player.auth_id,
	};
}

function secondhands_logic(item, quantity) {
	var new_item = cache_item(item);
	var done = false;
	var count = 0;
	var replace = null;
	if (
		!(
			!G.items[item.name].buy ||
			(G.items[item.name].upgrade && item.level >= 7) ||
			(G.items[item.name].compound && item.level >= 2)
		) ||
		G.items[item.name].cash ||
		item.expires ||
		item.acl
	) {
		return;
	}
	if (item.grace !== undefined) {
		new_item.grace = item.grace;
	}
	if (new_item.q !== undefined) {
		new_item.q = quantity;
	}
	delete new_item.v;
	new_item.rid = randomStr(5);
	for (var i = 0; i < S.sold.length; i++) {
		if (done) {
			return;
		}
		if (can_stack(S.sold[i], new_item)) {
			done = true;
			S.sold[i].q = S.sold[i].q + new_item.q;
			csold[i] = cache_item(S.sold[i], true);
		}
		if (S.sold[i].name == new_item.name && S.sold[i].level == new_item.level) {
			if (!S.sold[i].p) {
				replace = i;
			}
			count += 1;
		}
	}
	if (!done && (count < 5 || (new_item.p && replace !== null))) {
		var current = S.sold.length % 400;
		if (count >= 5) {
			current = replace;
		}
		S.sold[current] = new_item;
		csold[current] = cache_item(S.sold[current], true);
	}
}

function lostandfound_logic(item) {
	var done = false;
	var count = 0;
	var replace = null;
	item.rid = randomStr(5);
	for (var i = 0; i < S.found.length; i++) {
		if (done) {
			return;
		}
		if (can_stack(S.found[i], item)) {
			done = true;
			S.found[i].q = S.found[i].q + item.q;
			cfound[i] = cache_item(S.found[i], true);
		}
		if (S.found[i].name == item.name && S.found[i].level == item.level) {
			if (!S.found[i].p) {
				replace = i;
			}
			count += 1;
		}
	}
	if (!done && (count < 5 || (item.p && replace !== null))) {
		var current = S.found.length % 400;
		if (count >= 5) {
			current = replace;
		}
		S.found[current] = item;
		cfound[current] = cache_item(S.found[current], true);
	}
}

function server_loot(type) {
	if (type == "all") {
		for (var mtype in D.drops.monsters) {
			for (var j = 0; j < D.drops.monsters[mtype].length; j++) {
				if (D.drops.monsters[mtype][j][0] > 0.1) {
					D.drops.monsters[mtype][j][0] = 0.05;
				}
			}
		}
		for (var id in instances) {
			if (instances[id].map != instances[id].name) {
				continue;
			}
			for (var mid in instances[id].monsters) {
				if (instances[id].monsters[mid].frequency < 4 && instances.main) {
					drop_something(instances.main.players[NPC_prefix + "Kane"], instances[id].monsters[mid]);
				}
			}
		}
	}
	for (var id in chests) {
		var chest = chests[id];
		if (type != "all" && hsince(chests[id].date) < 48) {
			return;
		}
		delete chests[id];
		S.gold += chest.gold;
		if (chest.cash) {
			S.cash += chest.cash;
		}
		if (chest.items) {
			chest.items.forEach(function (item) {
				lostandfound_logic(item);
			});
		}
		if (chest.pvp_items) {
			chest.pvp_items.forEach(function (item) {
				lostandfound_logic(item);
			});
		}
	}
}

function server_tax(gold, preview) {
	var tax = 0;
	if (1) {
		tax = parseInt(gold * 0.1);
	} else if (S.gold < 500000000) {
		tax = parseInt(gold * 0.25);
	} else if (S.gold < 1000000000) {
		tax = parseInt(gold * 0.5);
	}
	if (!preview) {
		S.gold += tax;
	}
	return gold - tax;
}

function merchant_xp_logic(player, seller, price, tax) {
	if (is_same(player, seller)) {
		return;
	}
	if (!player.p.xpcache || Object.keys(player.p.xpcache).length > 120 || hsince(player.p.dt.last_xpcache) > 5 * 24) {
		player.p.xpcache = {};
		player.p.dt.last_xpcache = new Date();
	}
	if (!player.p.xpcache[seller.name]) {
		player.p.xpcache[seller.name] = 0;
	}
	var initial = player.p.xpcache[seller.name];
	player.p.xpcache[seller.name] = min(120000000, player.p.xpcache[seller.name] + round(price / 4));
	player.xp += player.p.xpcache[seller.name] - initial;
}

function merchant_xp_logic(player, seller, price, tax) {
	if (is_same(player, seller)) {
		return;
	}
	player.xp += tax * 3.2;
}

function trade_swap_xp(player, partner, value) {
	// A trade offer teaches a merchant below level 70 what selling the item at its value would.
	// No gold changes hands, so each partner account adds at most one level's worth every five days.
	if (player.type != "merchant" || player.level >= 70 || is_same(player, partner)) {
		return 0;
	}
	if (!player.p.swapxp || !player.p.dt || !player.p.dt.swapxp || hsince(player.p.dt.swapxp) > 5 * 24) {
		player.p.swapxp = {};
		player.p.dt = player.p.dt || {};
		player.p.dt.swapxp = new Date();
	}
	var known = Object.prototype.hasOwnProperty.call(player.p.swapxp, partner.owner);
	if (!known && Object.keys(player.p.swapxp).length >= 120) {
		return 0;
	}
	// The allowance is one level's worth at the merchant's current level, so it grows with a level-up in the window
	var earned = (known && player.p.swapxp[partner.owner]) || 0;
	var xp = max(0, min(round(value * player.tax * 3.2), G.levels[player.level] - earned));
	player.p.swapxp[partner.owner] = earned + xp;
	player.xp += xp;
	return xp;
}

function normalise(data) {
	// normalise(data,["gold","gold"],["num","inv"])
	for (var i = 1; i < arguments.length; i++) {
		var def = arguments[i];
		var name = def[0];
		var type = def[1];
		var value = data[name];
		if (type == "gold") {
			value = max(0, min(parseInt(value) || 0, 99999999999));
		}
		data[name] = value;
	}
}

function get_ip_raw(player) {
	if (!player.socket) {
		player = { socket: player };
	} // so get_ip_server(socket) works too [06/09/18]
	// return player.socket.handshake.address;
	// BEWARE: player.socket.request.connection.remoteAddress
	try {
		return player.socket.request.headers["x-forwarded-for"].split(",")[0].trim();
	} catch (e) {}
	try {
		if (player.last_ip) {
			return player.last_ip;
		}
		if (player.first_ip) {
			return player.first_ip;
		}
	} catch (e) {}
	try {
		return player.socket.request.connection.remoteAddress || player.socket.handshake.address;
	} catch (e) {}
	try {
		return player.socket.handshake.address;
	} catch (e) {}
}

function get_limit_identity(player) {
	return player && player.mainframe === true ? "mainframe:" + player.owner : get_ip_server(player);
}

function is_valid_mainframe_session(assignment, session_id) {
	return !!(
		assignment &&
		/^[0-9a-f]{32}$/.test(session_id || "") &&
		assignment.session_id === session_id &&
		assignment.desired_state === "running" &&
		new Date(assignment.access_until) > new Date()
	);
}

function get_ip_server(player) {
	var ip = get_ip_raw(player) || "";
	return ip.replace("::ffff:", "");
}

function quick_hash(str) {
	var hash = 0;
	if (str.length == 0) {
		return hash;
	}
	for (var i = 0; i < str.length; i++) {
		var char = str.charCodeAt(i);
		hash = (hash << 5) - hash + char;
		hash = hash & hash;
	}
	return hash;
}

function verify_steam_ticket(player, ticket) {
	try {
		if (!mode.legacy_steam_auth) return false;
		if (typeof ticket !== "string" || ticket.length > 8192 || !/^(?:[0-9a-f]{2})+$/i.test(ticket)) return false;
		if (!/^[0-9a-f]{64}$/i.test(keys.steam_key || "")) return false;
		var encoded = Buffer.from(ticket, "hex");
		// Reject bad padding synchronously before the library's stream-based decryptor runs.
		symmetricDecrypt(EncryptedAppTicket.decode(encoded).encryptedTicket, Buffer.from(keys.steam_key, "hex"));
		var parsed = SteamAppTicket.parseEncryptedAppTicket(encoded, keys.steam_key);
		if (!parsed || parsed.appID !== 777150) return false;
		var steam_id = parsed.steamID.getSteamID64();
		var issued = +parsed.ownershipTicketGenerated;
		var now = Date.now();
		// Encrypted app tickets expire 21 days after issue. Allow small clock differences.
		if (!/^[0-9]{16,20}$/.test(steam_id) || !(issued > 0 && issued <= now + 300000 && now - issued < 21 * 86400000))
			return false;
		player.auth_type = "steam";
		player.auth_id = steam_id;
		player.p.steam_id = steam_id;
		delete player.s.authfail;
		return true;
	} catch (e) {
		return false;
	}
}

function persisted_tauri_steam_id(owner, entity) {
	if (entity && entity.platform === "steam" && /^[0-9]{16,20}$/.test(entity.pid || "")) return entity.pid;
	if (owner && owner.platform === "steam" && /^[0-9]{16,20}$/.test(owner.pid || "")) return owner.pid;
	return "";
}

function apply_tauri_steam_auth(player, steam_id) {
	player.platform = "steam";
	player.pid = steam_id;
	player.auth_type = "steam";
	player.auth_id = steam_id;
	player.p.steam_id = steam_id;
	delete player.s.authfail;
}

async function persist_tauri_steam_install(owner, entity, auth, steam_id) {
	if (
		owner.platform === "steam" &&
		owner.pid === steam_id &&
		entity.platform === "steam" &&
		entity.pid === steam_id &&
		entity.info &&
		entity.info.p &&
		entity.info.p.steam_id === steam_id
	)
		return true;
	var R = await tx(
		async () => {
			R.owner = await tx_get(A.owner);
			R.entity = await tx_get(A.entity);
			if (!R.owner || !R.owner.info.auths.includes(A.auth)) ex("password_issue");
			if (!R.entity || R.entity.owner !== get_id(R.owner)) ex("no_character");
			await register_steam_referral_link(R.owner, A.steam_id, tx_get, tx_save, session);
			R.owner.platform = "steam";
			R.owner.pid = A.steam_id;
			R.entity.platform = "steam";
			R.entity.pid = A.steam_id;
			R.entity.info = R.entity.info || {};
			R.entity.info.p = R.entity.info.p || { dt: {} };
			R.entity.info.p.steam_id = A.steam_id;
			await tx_save(R.owner);
			await tx_save(R.entity);
		},
		{ owner: get_id(owner), entity: get_id(entity), auth: auth, steam_id: steam_id },
		3,
	);
	if (R.failed) console.error("#A Tauri Steam install link failed: " + R.reason);
	return !R.failed;
}

async function verify_tauri_steam_auth(player, owner, entity, data, socket) {
	var steam_id = persisted_tauri_steam_id(owner, entity);
	if (steam_id) {
		if (!(await persist_tauri_steam_install(owner, entity, data.auth, steam_id))) {
			socket.emit("tauri_auth_error", {
				reason: "steam_link_failed",
				stage: "persist_saved_id",
				ticket_received: !!data.ticket,
			});
			player.platform = "web";
			return false;
		}
		apply_tauri_steam_auth(player, steam_id);
		console.log("#A Tauri Steam persisted PID: " + (entity.info.name || entity.name) + " " + steam_id);
		socket.emit("tauri_auth", {
			status: "persisted_steam_id",
			pid: steam_id,
			ticket_received: !!data.ticket,
		});
		return true;
	}

	steam_id = await verify_tauri_steam_ticket(data.ticket);
	if (!steam_id) {
		console.error("#A Tauri Steam authentication failed: " + (entity.info.name || entity.name));
		socket.emit("tauri_auth_error", {
			reason: "steam_auth_failed",
			stage: "verify_ticket",
			ticket_received: !!data.ticket,
		});
		player.platform = "web";
		return false;
	}
	if (!(await persist_tauri_steam_install(owner, entity, data.auth, steam_id))) {
		socket.emit("tauri_auth_error", {
			reason: "steam_link_failed",
			stage: "persist_verified_ticket",
			ticket_received: !!data.ticket,
		});
		player.platform = "web";
		return false;
	}
	apply_tauri_steam_auth(player, steam_id);
	console.log("#A Tauri Steam ticket verified: " + (entity.info.name || entity.name) + " " + steam_id);
	socket.emit("tauri_auth", {
		status: "steam_ticket_verified",
		pid: steam_id,
		ticket_received: !!data.ticket,
	});
	return true;
}

function verify_mas_receipt(player, receipt) {
	if (player.p.mas_hash == quick_hash(receipt) && player.p.dt.mas_expire > new Date()) {
		player.auth_type = "mas";
		player.auth_id = player.p.mas_auth_id;
		delete player.s.authfail;
	} else {
		console.log("verify_mas_receipt for " + player.name);
		player.temp_auth = "mas";
		//player.mas_receipt=receipt;
		var content = { "receipt-data": receipt, password: keys.apple_token };
		var url = "https://buy.itunes.apple.com/verifyReceipt";
		fetch(url, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(content),
		})
			.then(function (response) {
				return response.json();
			})
			.then(function (body) {
				if (body && body.status == 0 && body.receipt.download_id && body.receipt.original_purchase_date_ms) {
					delete player.temp_auth;
					player.auth_type = "mas";
					player.auth_id = ("" + body.receipt.download_id).substr(0, 4) + body.receipt.original_purchase_date_ms;
					player.p.mas_auth_id = player.auth_id;
					player.p.mas_hash = quick_hash(receipt);
					player.p.dt.mas_expire = future_s(3 * 24 * 60 * 60);
					delete player.s.authfail;
				} else {
					delete player.temp_auth;
					console.log("#M: mas declined: " + player.name + " " + (body && body.status));
				}
			})
			.catch(function (err) {
				console.log("#M: mas error: " + player.name + " - " + err);
			});
	}
}

function verify_steam_ownership(player) {
	var url = "https://partner.steam-api.com/ISteamUser/CheckAppOwnership/v2/";
	var data = {
		key: keys.steam_publisher_web_apikey,
		steamid: player.p.steam_id,
		appid: "777150",
	};
	fetch(url + "?" + new URLSearchParams(data))
		.then(function (response) {
			return response.text();
		})
		.then(function (body) {
			console.log(body);
		})
		.catch(function (err) {
			console.log("verify_steam_ownership error", err);
		});
}

function invincible_logic(player, place) {
	if (is_pvp || G.maps[player.map].pvp) {
		player.s.invincible = { ms: max(6000, (player.s.invincible && player.s.invincible.ms) || 0) };
	}
}

function serverhop_logic(player) {
	delete player.s.hopsickness;
	player.p.entries = player.p.entries || [];
	var servers = {};
	var main = null;
	var mx = 0;
	var hops = 0;
	for (var i = player.p.entries.length - 2; i >= 0; i--) {
		var hours = Math.abs(new Date(player.p.entries[i + 1][1]) - new Date(player.p.entries[i][1])) / 36e5;
		servers[player.p.entries[i][0]] = (servers[player.p.entries[i][0]] || 0) + hours;
	}
	for (var id in servers) {
		if (servers[id] > mx) {
			main = id;
			mx = servers[id];
		}
	}
	for (var i = player.p.entries.length - 1; i >= 0; i--) {
		if (hsince(new Date(player.p.entries[i][1])) < 4 && player.p.entries[i][0] != main) {
			hops++;
		}
	}
	if (main && hops && main != region + server_name && player.level >= 60) {
		player.s.hopsickness = { ms: min(10000 * hops * hops, 3 * 60 * 60 * 1000) };
		if (hops > 20) {
			player.s.hopsickness.luck = -80;
			player.s.hopsickness.gold = -80;
			player.s.hopsickness.output = -50;
		} else if (hops > 15) {
			player.s.hopsickness.luck = -60;
			player.s.hopsickness.gold = -60;
			player.s.hopsickness.output = -40;
		} else if (hops > 10) {
			player.s.hopsickness.luck = -40;
			player.s.hopsickness.gold = -40;
			player.s.hopsickness.output = -30;
		} else if (hops > 5) {
			player.s.hopsickness.luck = -30;
			player.s.hopsickness.gold = -30;
			player.s.hopsickness.output = -20;
		} else if (hops > 2) {
			player.s.hopsickness.luck = -20;
			player.s.hopsickness.gold = -20;
			player.s.hopsickness.output = -10;
		}
		calculate_player_stats(player);
	}
	var c = [region + server_name, "" + new Date()];
	player.p.entries.push(c);
	if (player.p.entries.length > 60) {
		player.p.entries.shift();
	}
}

function serverhop_logic(player) {
	if (player.p.entries && player.p.entries[0] && player.p.entries[0][0] == region + server_name) {
		return;
	}
	delete player.s.hopsickness;
	if (!player.p.home) {
		player.p.home = region + server_name;
	}
	player.p.entries = [[region + server_name, "" + new Date()]];
	if (player.p.home != region + server_name && player.level >= 60 && server_name != "PVP") {
		add_condition(player, "hopsickness");
	}
}

function recent_character_server(character, minutes) {
	if (!character || !character.last_online || msince(character.last_online) >= minutes) {
		return "";
	}
	if (character.server) {
		return character.server.startsWith("SR_") ? character.server.slice(3) : character.server;
	}
	var entries = character.info && character.info.p && character.info.p.entries;
	return (entries && entries[0] && entries[0][0]) || "";
}

function realmfatigue_logic(player, characters) {
	if (player.type == "merchant") {
		delete player.s.realmfatigue;
		return;
	}
	var now = Date.now(),
		duration = G.conditions.realmfatigue.duration;
	var condition = player.s.realmfatigue;
	// Retain old saved countdowns on their first check; new conditions use a wall-clock deadline.
	var until = (condition && (condition.until || now + condition.ms)) || 0;
	var latest = server_information.foreign_activity(player.owner, player.real_id);
	var current_server = region + server_name;
	// Only login supplies character records, already fetched by authentication. Periodic checks use the cache.
	for (var i = 0; i < (characters || []).length; i++) {
		var character = characters[i];
		if (!character || get_id(character) == player.real_id || character.type == "merchant") {
			continue;
		}
		var recent_server = recent_character_server(character, duration / 60000);
		if (recent_server && recent_server != current_server) {
			latest = Math.max(latest, +new Date(character.last_online));
		}
	}
	if (latest && latest > now - duration) {
		// A stale snapshot cannot restart thirty minutes on every refresh.
		until = Math.max(until, latest + duration, characters && until <= now ? now + duration : 0);
	}
	if (until <= now) {
		if (condition) {
			delete player.s.realmfatigue;
			player.u = true;
			player.cid++;
		}
		return;
	}
	if (!condition) add_condition(player, "realmfatigue", { ms: until - now });
	else if (condition.until != until) {
		player.u = true;
		player.cid++;
	}
	player.s.realmfatigue.ms = until - now;
	player.s.realmfatigue.until = until;
}

async function pull_server_information() {
	if (Date.now() < server_information.next_pull) return;
	server_information.next_pull = Date.now() + 30000;
	var ids = Object.values(options.servers)
		.filter(function (definition) {
			return !definition.inactive;
		})
		.map(function (definition) {
			return "SR_" + definition.region + definition.name;
		});
	try {
		var snapshots = await db
			.collection("server")
			.find(
				{ _id: { $in: ids } },
				{
					projection: {
						_id: 1,
						key: 1,
						address: 1,
						region: 1,
						name: 1,
						version: 1,
						online: 1,
						updated: 1,
						"info.players": 1,
						"info.observers": 1,
						"info.merchants": 1,
						"info.total_players": 1,
						"info.recent_characters": 1,
					},
				},
			)
			.maxTimeMS(5000)
			.toArray();
		server_information.receive(snapshots);
	} catch (e) {
		// Retain the last snapshots on failure; their activity timestamps continue to age normally.
		log_trace("server_information", e);
	}
}

function has_home_server_bonus(player) {
	return player.p && player.p.home == region + server_name && !(player.s && player.s.realmfatigue);
}

function ghash(entity, zone, a_d, b_d) {
	//zone is the square's dimension, a_d, and b_d are displacements
	var a = floor((1.0 * entity.x) / zone) + (a_d || 0);
	var b = floor((1.0 * entity.y) / zone) + (b_d || 0);
	return a + "|" + b;
}

function set_ghash(hash, entity, zone) {
	var h = ghash(entity, zone);
	if (!hash[h]) {
		hash[h] = {};
	}
	hash[h][entity.id] = entity;
}

function get_nearby_ghash(hash, entity, zone) {
	var d = [-1, 0, 1];
	var l = [];
	var h;
	for (var i = 0; i < 3; i++) {
		for (var j = 0; j < 3; j++) {
			h = ghash(entity, zone, d[i], d[j]);
			for (var id in hash[h]) {
				l.push(hash[h][id]);
			}
		}
	}
	return l;
}

function screenshot_npc(player, args) {
	if (!args) {
		args = {};
	}
	if (!args.name) {
		args.name = randomStr(10);
	}
	instance = instances[player.in];
	var npc = create_npc(
		{
			name: args.name,
			level: args.level || 40,
			speed: 1200,
			hp: 100000000,
			skin: args.skin || "mranger",
			cx: args.cx || [],
		},
		{ position: [player.x, player.y], id: args.name },
		instance,
	);
	if (args.stand) {
		npc.p.stand = args.stand;
	}
	npc.screenshot = true;
	npc.direction = player.direction;
	npc.id = args.name;
	instance.players[NPC_prefix + npc.id] = npc;
}

function get_npc_coords(id) {
	for (var iid in instances) {
		if (G.maps[iid] && G.maps[iid].ref && G.maps[iid].ref[id]) {
			return G.maps[iid].ref[id];
		}
	}
	return { x: 0, y: 0, map: "main", in: "main" };
}

function pmap_remove(player) {
	try {
		delete instances[player.in].pmap[player.last_hash][player.id];
		if (!Object.keys(instances[player.in].pmap[player.last_hash]).length) {
			delete instances[player.in].pmap[player.last_hash];
		}
	} catch (e) {}
}

function pmap_get(player) {
	var hash = ghash(player, 6);
	if (!instances[player.in].pmap[hash]) {
		return {};
	}
	return instances[player.in].pmap[hash];
}

function pmap_add(player) {
	var hash = ghash(player, 6);
	if (!instances[player.in].pmap[hash]) {
		instances[player.in].pmap[hash] = {};
	}
	instances[player.in].pmap[hash][player.id] = player;
	player.last_hash = hash;
}

function pmap_move(player) {
	var hash = ghash(player, 6);
	if (player.last_hash == hash) {
		return;
	}
	pmap_remove(player);
	pmap_add(player);
}

function init_tavern() {
	if (!instances.tavern) {
		return;
	}
	tavern = instances.tavern;
	tavern.roulette = {
		state: "bets",
		next: future_s(25),
		odds: {
			red: 2,
			black: 2,
			odd: 2,
			even: 2,
			"1/3": 3,
			"2/3": 3,
			"3/3": 3,
			"1/2": 2,
			"2/2": 2,
			"3n": 3,
			"3n+1": 3,
			"3n+2": 3,
		},
		gain: 0,
		players: {},
	};
	for (var i = 0; i <= 36; i++) {
		tavern.roulette.odds["" + i] = 36;
	}
	tavern.poker = {
		rooms: [],
		gain: 0,
	};
	tavern.dice = {
		rolls: [],
		state: "lock",
		seconds: 0,
		next: future_s(1),
		players: {},
		bets: [],
	};
	tavern.dice.num =
		"" +
		parseInt(Math.random() * 10) +
		"" +
		parseInt(Math.random() * 10) +
		"." +
		parseInt(Math.random() * 10) +
		"" +
		parseInt(Math.random() * 10);
	tavern.info.dice = "lock";
	tavern.info.num = tavern.dice.num;
	tavern.info.seconds = tavern.dice.seconds;
}

function house_debt() {
	var gold = 0;
	for (var id in tavern.dice.players) {
		var player = players[id];
		if (!player) {
			continue;
		}
		for (var b_id in player.bets || {}) {
			var bet = player.bets[b_id];
			if (bet.type != "dice") {
				continue;
			}
			gold += bet.win - bet.edge - bet.gold;
		}
	}
	gold += tavern_wheel_debt();
	gold += tavern_slots_debt();
	return gold;
}

function house_edge() {
	var gold = S.gold - house_debt();
	if (gold > 5000000000) {
		return 0.5;
	}
	if (gold > 2000000000) {
		return 1;
	}
	if (gold > 1000000000) {
		return 1.5;
	}
	return 2;
}

var dice_last_roll = 0;
function tavern_loop() {
	try {
		if (!server.live || !instances.tavern) {
			return;
		}
		var c = new Date();
		if (c > tavern.dice.next) {
			if (tavern.dice.state == "bets") {
				tavern.dice.seconds += 1;
				tavern.info.seconds = tavern.dice.seconds;
				if (tavern.dice.seconds >= 30) {
					tavern.info.dice = tavern.dice.state = "roll";
					dice_last_roll = tavern.info.num;
					delete tavern.info.num;
					tavern.dice.next = future_s(10);
					instance_emit(tavern, "dice", { state: "roll" });
					//server_log("Dice: Bets Over");
				}
			} else if (tavern.dice.state == "roll") {
				tavern.info.dice = tavern.dice.state = "lock";
				tavern.info.num = tavern.dice.num;
				tavern.dice.next = future_s(1.6);
				for (var id in tavern.dice.players) {
					var player = players[id];
					if (!player) {
						continue;
					}
					for (var b_id in player.bets || {}) {
						var bet = player.bets[b_id];
						if (bet.type != "dice") {
							continue;
						}
						delete players[bet.pid].bets[bet.id];
						tavern.dice.bets.push(bet);
						if (
							(bet.dir == "up" && parseFloat(tavern.dice.num) >= bet.num) ||
							(bet.dir == "down" && parseFloat(tavern.dice.num) <= bet.num)
						) {
							if (player.type == "merchant") {
								player.xp += parseInt(bet.edge * 7.2);
							}
							player.gold += bet.win - bet.edge;
							S.gold -= bet.win - bet.edge - bet.gold;
							if (bet.win - bet.edge - bet.gold >= 12000000) {
								lstack(S.logs.dice, { name: player.name, gold: bet.win - bet.edge - bet.gold, odds: bet.odds });
							}
						} else {
							if (bet.gold >= 10000000) {
								lstack(S.logs.dice, { name: player.name, gold: -bet.gold, odds: bet.odds });
							}
							S.gold += bet.gold;
						}
					}
				}
				instance_emit(tavern, "dice", {
					state: "lock",
					num: tavern.dice.num,
					text: tavern.dice.text,
					key: tavern.dice.key,
				});
				//server_log("Dice: Roll Over - Locking");
			} else if (tavern.dice.state == "lock") {
				tavern.dice.state = "suspense";
				tavern.dice.bets.forEach(function (bet) {
					var player = players[bet.pid];
					if (!player) {
						return;
					}
					if (
						(bet.dir == "up" && parseFloat(tavern.dice.num) >= bet.num) ||
						(bet.dir == "down" && parseFloat(tavern.dice.num) <= bet.num)
					) {
						player.socket.emit(
							"game_log",
							localization.message(
								"server.game_log.won_gold",
								{ amount: String(to_pretty_num(bet.win)), num: String(tavern.dice.num) },
								{ color: "gold" },
							),
						);
						player.socket.emit(
							"game_log",
							localization.message(
								"server.game_log.house_edge_gold",
								{ amount: String(to_pretty_num(bet.edge)) },
								{ color: "gray" },
							),
						);
						instance_emit(tavern, "tavern", {
							event: "won",
							name: player.name,
							type: "dice",
							num: bet.num,
							gold: bet.win,
							dir: bet.dir,
							net: bet.win - bet.gold - bet.edge,
						});
						if (bet.request_id) {
							player.socket.emit("game_response", {
								response: "data",
								place: "dice",
								request_id: bet.request_id,
								success: true,
								won: true,
								roll: parseFloat(tavern.dice.num),
								num: bet.num,
								direction: bet.dir,
								wager: bet.gold,
								payout: bet.win - bet.edge,
								net: bet.win - bet.gold - bet.edge,
								edge: bet.edge,
							});
						}
					} else {
						player.socket.emit(
							"game_log",
							localization.message(
								"server.game_log.lost_gold_2",
								{ amount: String(to_pretty_num(bet.gold)), num: String(tavern.dice.num) },
								{ color: "gray" },
							),
						);
						instance_emit(tavern, "tavern", {
							event: "lost",
							name: player.name,
							type: "dice",
							num: bet.num,
							gold: bet.gold,
							dir: bet.dir,
						});
						if (bet.request_id) {
							player.socket.emit("game_response", {
								response: "data",
								place: "dice",
								request_id: bet.request_id,
								success: true,
								won: false,
								roll: parseFloat(tavern.dice.num),
								num: bet.num,
								direction: bet.dir,
								wager: bet.gold,
								payout: 0,
								net: -bet.gold,
								edge: bet.edge,
							});
						}
					}
					if (player.xp >= player.max_xp) {
						resend(player, "reopen");
					} else {
						resend(player, "reopen+nc");
					}
				});
				tavern.dice.next = future_s(2);
				//server_log("Dice: Locked - Suspensing");
			} else if (tavern.dice.state == "suspense") {
				var timer = new Date();
				tavern.info.dice = tavern.dice.state = "bets";
				tavern.info.seconds = tavern.dice.seconds = 0;
				tavern.dice.players = {};
				tavern.dice.bets = [];
				tavern.dice.num =
					"" +
					parseInt(Math.random() * 10) +
					"" +
					parseInt(Math.random() * 10) +
					"." +
					parseInt(Math.random() * 10) +
					"" +
					parseInt(Math.random() * 10);
				tavern.dice.key = randomStr(20 + parseInt(Math.random() * 20));
				var initials = "";
				for (var id in tavern.players) {
					if (!tavern.players[id].npc) {
						initials += tavern.players[id].name[0];
					}
				}
				tavern.dice.text =
					"Num: " +
					tavern.dice.num +
					" Initials: " +
					initials +
					" Random: " +
					randomStr(16 + parseInt(Math.random() * 16));
				var hmac = crypto.createHmac("sha256", tavern.dice.key);
				hmac.update(tavern.dice.text);
				tavern.dice.hex = hmac.digest("hex");
				hmac.end();
				instance_emit(tavern, "dice", { state: "bets", hex: tavern.dice.hex, algorithm: "hmac-sha256" });
				if (gameplay == "hardcore" && Math.random() < 0.07 && dice_last_roll) {
					tavern.dice.num = dice_last_roll;
				}
				//server_log("Dice: Bets Starting For: "+tavern.dice.num+" in "+mssince(timer)+"ms");
			}
		}
		if (c > tavern.roulette.next && 0) {
			if (tavern.roulette.state == "bets") {
				server_log("Roulette: Bets Over");
				tavern.roulette.state = "roll";
				tavern.roulette.next = future_s(10);
			} else if (tavern.roulette.state == "roll") {
				tavern.roulette.roll = floor(Math.random() * 37);
				tavern.roulette.state = "award";
				tavern.roulette.next = future_s(5);
				server_log("Roulette: Rolled " + tavern.roulette.roll);
			} else if (tavern.roulette.state == "award") {
				var winners = {};
				var roll = tavern.roulette.roll;
				if (roll == 0) {
					winners["0"] = 1;
				} else {
					if (roll % 2) {
						winners["odd"] = 1;
					} else {
						winners["even"] = 1;
					}

					if ([2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35].indexOf(roll) != -1) {
						winners["black"] = 1;
					} else {
						winners["red"] = 1;
					}

					if (roll <= 12) {
						winners["1/3"] = 1;
					} else if (roll <= 24) {
						winners["2/3"] = 1;
					} else {
						winners["3/3"] = 1;
					}

					if (roll <= 18) {
						winners["1/2"] = 1;
					} else {
						winners["2/2"] = 1;
					}

					if (roll % 3 == 1) {
						winners["3n+1"] = 1;
					} else if (roll % 3 == 2) {
						winners["3n+2"] = 1;
					} else {
						winners["3n"] = 1;
					}
				}
				var totals = {};
				try {
					for (var id in tavern.roulette.players) {
						var player = players[id];
						if (!player) {
							continue;
						}
						for (var b_id in player.bets || {}) {
							var bet = player.bets[b_id];
							if (bet.type != "roulette") {
								continue;
							}
							if (!totals[bet.pid]) {
								totals[bet.pid] = 0;
							}
							if (winners[bet.odd]) {
								totals[bet.pid] += bet.gold * tavern.roulette.odds[bet.odd];
								tavern.roulette.gain -= bet.gold * tavern.roulette.odds[bet.odd];
							} else {
								tavern.roulette.gain += bet.gold;
							}
							// else totals[bet.pid]-=bet.gold;
							if (players[bet.pid]) {
								delete players[bet.pid].bets[bet.id];
								if (winners[bet.odd]) {
									players[bet.pid].gold += bet.gold * tavern.roulette.odds[bet.odd];
								}
							}
						}
					}
				} catch (e) {
					log_trace("Critical-roulette_win", e);
				}
				server_log("Roulette: Awards | Gain: " + to_pretty_num(tavern.roulette.gain));
				for (var id in totals) {
					var player = players[id];
					if (!player) {
						continue;
					}
					if (winners["0"]) {
						player.socket.emit(
							"game_log",
							localization.message(
								"server.game_log.the_lucky_number_is_green",
								{ roll: String(roll) },
								{ color: "#2E7C2A" },
							),
						);
					} else if (winners["red"]) {
						player.socket.emit(
							"game_log",
							localization.message(
								"server.game_log.the_lucky_number_is_red",
								{ roll: String(roll) },
								{ color: "#911609" },
							),
						);
					} else {
						player.socket.emit(
							"game_log",
							localization.message(
								"server.game_log.the_lucky_number_is_black",
								{ roll: String(roll) },
								{ color: "#5C5D5D" },
							),
						);
					}
					if (!totals[id]) {
						player.socket.emit("game_log", localization.message("server.game_log.better_luck_next_time", {}));
					} else {
						player.socket.emit(
							"game_log",
							localization.message(
								"server.game_log.you_ve_won_gold",
								{ amount: String(to_pretty_num(totals[id])) },
								{ color: "gold" },
							),
						);
					}
					resend(player, "reopen+nc");
				}
				tavern.roulette.state = "bets";
				tavern.roulette.next = future_s(25);
				server_log("Roulette: Bets Open");
			}
		}
		tavern.poker.rooms.forEach(function (room) {
			if (room.state == "shuffle") {
				room.cards = [];
				for (var i = 1; i <= 52; i++) {
					room.cards.push(i);
				}
				shuffle(room.cards);
			}
		});
		tavern_poker_tick();
	} catch (e) {
		log_trace("Critical-tavern_loop", e);
	}
}

function weapon_stat_attack(type, stats, weapon_attack) {
	return (
		weapon_attack *
		(type === "paladin"
			? stats.str / 20 + stats.int / 40
			: stats[(G.classes[type] || G.classes.merchant).main_stat] / 20)
	);
}

// NPC transfers keep instance/spatial membership without player save or travel penalties.
function transport_npc_to(npc, destination, point, effect) {
	var instance = instances[destination],
		previous = instances[npc.in];
	if (!npc.is_npc || !instance || !point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
	if (destination !== npc.in) {
		if (previous) {
			remove_entity_emit(npc, "disappear", { id: npc.id, reason: "transport", effect: effect ? 1 : 0 });
			delete previous.players[npc.id];
			previous.npcs--;
		}
		instance.players[npc.id] = npc;
		instance.npcs++;
	}
	pmap_remove(npc);
	npc.in = destination;
	npc.map = instance.map;
	npc.x = npc.going_x = point.x;
	npc.y = npc.going_y = point.y;
	npc.vx = npc.vy = 0;
	npc.moving = false;
	npc.abs = npc.u = true;
	npc.position_id = (npc.position_id || 0) + 1;
	npc.m++;
	npc.cid++;
	resume_instance(instance);
	pmap_add(npc);
	return true;
}

function create_npc(npc, map_def, instance) {
	var entity = {
		speed: npc.speed || 20,
		attack: npc.attack || 100,
		range: npc.range || 40,
		level: npc.level || 100,
		hp: npc.hp || 1200,
		max_hp: npc.hp || 1200,
		armor: 500,
		mp: 2000,
		a: {},
		xp: 0,
		pdps: 0, // once got killed by a blaster ... [07/04/21]
		skin: npc.skin,
		name: npc.name,
		red_zone: 0,
		in: instance.name,
		map: instance.map,
		def: npc,
		npc: map_def.id,
		ntype: map_def.id,
		is_player: true,
		is_npc: true,
		type: npc["class"] || "merchant",
		id: "$" + npc.name,
		gold: 0,
		items: [],
		citems: [],
		cid: 0,
		u: true,
		citizen: true,
		luckm: 1, // for loot_all_monsters
		s: {},
		c: {},
		q: {},
		p: {},
		m: 0,
		slots: {},
		bets: {},
		vision: [0, 0],
		socket: false_socket,
		cx: npc.cx || {},
		base: { h: 8, v: 7, vn: 2 },
		last: { move: new Date(), attack: really_old, attacked: really_old },
		delay: npc.delay || 600,
		d_multiplier: 1,
		steps: npc.steps || 40,
	};

	if (npc.slots) {
		entity.slots = npc.slots;
	}
	if (npc.projectile) {
		entity.projectile = npc.projectile;
	}

	if (map_def.positions) {
		entity.x = map_def.positions[0][0];
		entity.y = map_def.positions[0][1];
		entity.positions = map_def.positions;
	} else {
		entity.x = map_def.position[0];
		entity.y = map_def.position[1];
		if (npc.type == "fullstatic" && map_def.position.length == 3) {
			entity.direction = map_def.position[2];
		}
	}

	if (map_def.boundary) {
		entity.boundary = map_def.boundary;
	}
	if (map_def.loop) {
		entity.going_x = entity.x;
		entity.going_y = entity.y;
		start_moving_element(entity);
		entity.loop = true;
		entity.last_m = 0;
	}

	if (npc.role == "citizen" || npc.moving) {
		entity.movable = true;
	}
	return entity;
}

// Takes a live NPC off a running map (a seasonal NPC whose time is over); everyone there is told it left
function remove_live_npc(instance, id) {
	var def = G.npcs[id],
		key = def && NPC_prefix + def.name,
		npc = key && instance.players[key];
	if (!npc) return false;
	instance_emit(instance, "disappear", { id: npc.id, reason: "left" });
	// everyone in the instance was just told, forget it in seen too [26/09/26]
	for (var pid in instance.players) if (instance.players[pid].seen) delete instance.players[pid].seen[npc.id];
	for (var oid in instance.observers) if (instance.observers[oid].seen) delete instance.observers[oid].seen[npc.id];
	if (instance.pmap[npc.last_hash]) delete instance.pmap[npc.last_hash][npc.id];
	delete instance.players[key];
	if (npcs[id] === npc) delete npcs[id];
	instance.npcs--;
	return true;
}

function create_instance(name, map_name, args) {
	if (!map_name) {
		map_name = name;
	}
	if (!smap_data[map_name] && smap_data[map_name] != -1) {
		server_bfs(map_name);
		// Workers receive a snapshot at startup; publish grids for maps opened later.
		for (var worker of workers) {
			worker.postMessage({
				type: "map_data",
				map: map_name,
				smap_data: smap_data[map_name],
				amap_data: amap_data[map_name],
			});
		}
	}
	if (!args) {
		args = {};
	}
	var instance = {
		players: {},
		monsters: {},
		observers: {},
		map: map_name,
		allow: true,
		name: name,
		pmap: {},
		rage_list: [],
		last_update: future_ms(parseInt(Math.random() * 30)),
		last_player: future_s(240),
		npcs: 0,
		paused: false,
		info: {},
		operators: 1,
	};
	instances[name] = instance;
	if (args.solo) {
		instance.solo = args.solo;
	}
	if (args.pvp) {
		instance.pvp = true;
		instance.allow = false;
	}
	if (args.event) {
		instance.allow = false;
	}
	var map = G.maps[map_name];
	if (map.mount && gameplay == "normal") {
		instance.mount = true;
	}
	for (var i = 0; i < (map.monsters || []).length; i++) {
		var map_def = map.monsters[i];
		if (map_def.special) {
			continue;
		}
		if (map_def.rage) {
			map_def.id = randomStr(5);
			instance.rage_list.push(map_def);
		}
		for (var j = 0; j < map_def.count; j++) {
			if (G.monsters[map_def.type].announce) {
				setTimeout(new_monster_f(name, map_def), 120 * 1000);
			} else {
				new_monster(name, map_def);
			}
		}
	}
	// for(var i=0;i<(map.specials||[]).length;i++)
	// {
	// 	var map_def=map.specials[i];
	// 	new_monster(name,map_def,1);
	// }
	// console.log(JSON.stringify(instance.players));
	for (var i = 0; i < (map.npcs || []).length; i++) {
		var map_def = map.npcs[i];
		var def = G.npcs[map_def.id];
		if (instance.players[NPC_prefix + def.name]) {
			console.log("NPC NAME CLASH: " + def.name);
			shutdown_routine();
		}
		var npc = (instance.players[NPC_prefix + def.name] = create_npc(def, map_def, instance));
		npcs[map_def.id] = npc;
		instance.npcs += 1;
	}
	map.spawns.forEach(function (spawn) {
		var cdist = closest_line(map_name, spawn[0], spawn[1]);
		if (cdist < 12) {
			console.log(
				"Spawn [" + map_name + "," + spawn[0] + "," + spawn[1] + "] is " + cdist + " close to a line! >=12 is a must.",
			);
		}
	});
	server_log("Created an instance of " + instances[name].map, 1);
	return instance;
}

function pause_instance(instance) {
	server_log("Paused: " + instance.name);
	instance.paused = true;
}

function resume_instance(instance) {
	if (!instance.paused) {
		return;
	}
	// server_log("Resumed: "+instance.name);
	instance.paused = false;
	update_instance(instance);
}

function destroy_instance(name) {
	if (!instances[name]) return;
	for (var id in instances[name].players) {
		var player = instances[name].players[id];
		if (player.npc) {
			continue;
		}
		if (
			player.state &&
			!player.state.restored &&
			instances[player.state.map] &&
			!instances[player.state.map].mount &&
			player.in != name
		) {
			transport_player_to(player, player.state.map, [player.state.x, player.state.y]);
		} else {
			transport_player_to(player, "main");
		}
		restore_state(player);
		resend(player, "cid+reopen"); // reopen for abtesting
	}
	for (var id in instances[name].observers) {
		var observer = instances[name].observers[id];
		transport_observer_to(
			observer,
			observer_map,
			observer_map,
			observer_x,
			observer_y + ((observer.socket.desktop && 120) || 0),
		);
	}
	for (var id in instances[name].monsters) {
		remove_monster(instances[name].monsters[id], { silent: true }); // to make sure targets are always updated
	}
	server_log("Deleted an instance of " + instances[name].map, 1);
	delete instances[name];
}

function spawn_special_monster(type) {
	if (type == "pinkgoo") {
		var packs = [];
		["main", "cave", "halloween", "winterland"].forEach(function (m) {
			G.maps[m].monsters.forEach(function (p) {
				if (!p.boundaries) {
					packs.push({ type: "pinkgoo", boundary: p.boundary, count: 1, i: m });
				} // comment boundary out next year [09/02/19]
			});
		});
		var pack = packs[floor(Math.random() * packs.length)];
		pack.gold = D.monster_gold.pinkgoo;
		server_log("Love Goo: " + JSON.stringify(pack));
		new_monster(pack.i, pack);
		broadcast("game_event", { name: "pinkgoo", map: pack.i });
	}
	if (type == "crabxx") {
		var pack = null;
		["main"].forEach(function (m) {
			G.maps[m].monsters.forEach(function (p) {
				if (p.type == "crabx") {
					pack = { type: "crabxx", boundary: p.boundary, count: 1, i: m };
				}
			});
		});
		pack.gold = D.monster_gold.crabxx;
		server_log("Crab XX: " + JSON.stringify(pack));
		new_monster(pack.i, pack);
		broadcast("game_event", { name: "crabxx", map: pack.i });
	}
	if (type == "snowman") {
		var packs = [];
		["winterland"].forEach(function (m) {
			G.maps[m].monsters.forEach(function (p) {
				if (!p.boundaries) {
					packs.push({ type: "snowman", boundary: p.boundary, count: 1, i: m });
				}
			});
		});
		var pack = packs[floor(Math.random() * packs.length)];
		pack.gold = D.monster_gold.snowman;
		pack = { type: "snowman", boundary: [682, -967, 1482, -779], count: 1, i: "winterland" };
		server_log("Snowman: " + JSON.stringify(pack));
		new_monster(pack.i, pack);
		broadcast("game_event", { name: "snowman", map: pack.i, x: 900, y: -800 });
	}
	if (type == "dragold") {
		var packs = [];
		var pack = packs[floor(Math.random() * packs.length)];
		pack = { type: "dragold", boundary: [1018, -940, 1385, -624], count: 1, i: "cave" };
		pack.gold = 100000;
		server_log("Dragold: " + JSON.stringify(pack));
		new_monster(pack.i, pack);
		broadcast("game_event", { name: "dragold", map: pack.i, x: 900, y: -800 });
	}
	if (type == "franky") {
		var map = "level2w";
		var pack = { type: "franky", boundary: G.maps[map].monsters[0].boundary, count: 1, i: map };
		pack.gold = D.monster_gold.franky;
		server_log("Franky: " + JSON.stringify(pack));
		new_monster(pack.i, pack);
		broadcast("game_event", {
			name: "franky",
			map: pack.i,
			x: G.maps[map].monsters[0].boundary[0],
			y: G.maps[map].monsters[0].boundary[1],
		});
	}
	if (type == "horseman") {
		// Rides out of the north graveyard and roams Spooky Forest like the Ice Golem.
		var map = "halloween";
		var pack = { type: "horseman", boundary: [-460, -1700, -350, -1580], count: 1, i: map, roam: true };
		pack.gold = D.monster_gold.horseman;
		server_log("Headless Horseman: " + JSON.stringify(pack));
		new_monster(pack.i, pack);
		broadcast("game_event", { name: "horseman", map: pack.i, x: -405, y: -1640 });
	}
	if (type == "icegolem") {
		var map = "winterland";
		var pack = { type: "icegolem", boundary: [782.25, 395.96, 888.71, 450.28], count: 1, i: map, roam: true };
		pack.gold = D.monster_gold.icegolem;
		server_log("Ice Golem: " + JSON.stringify(pack));
		new_monster(pack.i, pack);
		broadcast("game_event", { name: "icegolem", map: pack.i, x: pack.boundary[0], y: pack.boundary[1] });
	}
	if (type == "mrpumpkin" || type == "mrgreen" || type == "grinch") {
		var pack = {};
		var map = "none";
		for (var mname in G.maps) {
			var def = G.maps[mname];
			if (def.ignore) {
				continue;
			}
			(def.monsters || []).forEach(function (p) {
				if (p.type == type) {
					pack = p;
					map = mname;
				}
			});
		}
		server_log(G.monsters[type].name + ": " + JSON.stringify(pack));
		var monster = new_monster(map, pack);
		broadcast("game_event", { name: type, map: map, x: pack.boundary[0], y: pack.boundary[1] });
		if (type == "grinch") {
			monster.extra_gold = 12000000;
		}
	}
	if (type == "slenderman") {
		var packs = [];
		var m = random_one(["cave", "halloween", "spookytown"]);
		var p = random_place(m);
		var pack = { type: "slenderman", boundary: [p.x, p.y, p.x, p.y], count: 1, i: m };
		pack.gold = D.monster_gold.slenderman;
		//server_log("Love Goo: "+JSON.stringify(pack));
		var monster = new_monster(pack.i, pack);
		broadcast("game_event", { name: "slenderman", map: pack.i });
	}
	if (type == "tiger") {
		var packs = [];
		var m = random_one(["cave", "main"]);
		var p = random_place(m);
		var pack = { type: "tiger", boundary: [p.x, p.y, p.x, p.y], count: 1, i: m };
		pack.gold = D.monster_gold.tiger;
		//server_log("Love Goo: "+JSON.stringify(pack));
		var monster = new_monster(pack.i, pack);
		broadcast("game_event", { name: "tiger", map: pack.i });
	}
	if (type == "wabbit") {
		var packs = [];
		["main", "cave", "halloween", "winterland", "tunnel", "mansion", "winter_cave"].forEach(function (m) {
			G.maps[m].monsters.forEach(function (p) {
				if (!p.boundaries) {
					packs.push({ type: "wabbit", boundary: p.boundary, count: 1, i: m, roam: true });
				}
			});
		});
		var pack = packs[floor(Math.random() * packs.length)];
		pack.gold = D.monster_gold.wabbit;
		//server_log("Love Goo: "+JSON.stringify(pack));
		new_monster(pack.i, pack);
		broadcast("game_event", { name: "wabbit", map: pack.i });
	}
	if (type == "goldenbat") {
		var packs = [];
		["cave"].forEach(function (m) {
			G.maps[m].monsters.forEach(function (p) {
				if (!p.boundaries) {
					packs.push({ type: "goldenbat", boundary: p.boundary, count: 1, i: m, roam: true });
				}
			});
		});
		var pack = packs[floor(Math.random() * packs.length)];
		pack.gold = D.monster_gold.goldenbat;
		//server_log("Love Goo: "+JSON.stringify(pack));
		new_monster(pack.i, pack);
		// broadcast("game_event",{name:"goldenbat",map:pack.i});
	}
	if (type == "goldenbot") {
		var packs = [];
		["uhills"].forEach(function (m) {
			G.maps[m].monsters.forEach(function (p) {
				if (!p.boundaries && (p.type === "targetron" || p.type === "sparkbot")) {
					packs.push({ type: "goldenbot", boundary: p.boundary, count: 1, i: m, roam: true });
				}
			});
		});
		var pack = packs[floor(Math.random() * packs.length)];
		pack.gold = D.monster_gold.goldenbot;
		new_monster(pack.i, pack);
		// broadcast("game_event",{name:"goldenbot",map:pack.i});
	}
	if (type == "manyeye" || type == "mimic" || type == "paledino") {
		// Rare variants appear inside a random pack boundary of the monster they replace.
		var parent = { manyeye: "oneeye", mimic: "kobold", paledino: "odino" }[type];
		var packs = [];
		for (var m in G.maps) {
			(G.maps[m].monsters || []).forEach(function (p) {
				if (!p.boundaries && p.type === parent) {
					// The Mimic waits in place like a chest; the others wander their pack's area.
					packs.push({ type: type, boundary: p.boundary, count: 1, i: m, roam: type != "mimic" });
				}
			});
		}
		if (packs.length) {
			var pack = packs[floor(Math.random() * packs.length)];
			pack.gold = D.monster_gold[type];
			new_monster(pack.i, pack);
		}
	}
	if (type == "cutebee") {
		var packs = [];
		["main"].forEach(function (m) {
			G.maps[m].monsters.forEach(function (p) {
				if (!p.boundaries) {
					packs.push({ type: "cutebee", boundary: p.boundary, count: 1, i: m, roam: true });
				}
			});
		});
		var pack = packs[floor(Math.random() * packs.length)];
		pack.gold = D.monster_gold.cutebee;
		//server_log("Love Goo: "+JSON.stringify(pack));
		new_monster(pack.i, pack);
	}
}

function collect_signups(event) {
	var names = [];
	var toggle = 0;
	for (var name in signups) {
		names.push(name);
	}
	shuffle(names);
	names.forEach(function (name) {
		var player = players[name_to_id[name]];
		if (!player) {
			return;
		}

		if (event == "abtesting") {
			player.team = (toggle == 1 && "A") || "B";
			toggle = 1 - toggle;
		}

		if (event == "abtesting" && player.team == "A") {
			transport_player_to(player, event, 2);
			resend(player, "cid");
		} else if (event == "abtesting" && player.team == "B") {
			transport_player_to(player, event, 3);
			resend(player, "cid");
		} else {
			transport_player_to(player, event);
		}
	});
}

var event_schedule = null;
function event_schedule_state() {
	if (!event_schedule) {
		event_schedule = event_schedule_rules.create_schedule({
			saved: S.schedule,
			offset: E.schedule.time_offset,
			pools: { dailies: dailies, nightlies: nightlies },
			realm: region + server_name,
			season_open: function (season, at) {
				return !!events[season] && !(event_ends[season] && at >= Date.parse(event_ends[season]));
			},
		});
		S.schedule = event_schedule.state();
	}
	return event_schedule;
}

// Starts each published occurrence once, after the two-minute startup grace, and marks it
// finished when its event ends. The lineup is saved right away so a restart cannot repeat it.
function event_schedule_tick(now) {
	var schedule = event_schedule_state(),
		change = false,
		due = schedule.tick(now, { can_start: msince(server_start) > 2 });
	if (due.length) {
		// Save the lineup with these marked live before starting them, so a crash cannot start them twice.
		due.forEach((occurrence) => (occurrence.starting = true));
		save(Server).then(
			function () {
				var at = Date.now();
				due.forEach(function (occurrence) {
					delete occurrence.starting;
					// The season may have closed, or the server begun stopping, while the save was running.
					if (!server.live || (occurrence.season && !events[occurrence.season]))
						return schedule.finish(occurrence.event, at, "missed");
					if (occurrence.event == "witchcipher") witch_cipher_start(occurrence);
					else if (occurrence.event == "graveyard") graveyard_start(occurrence);
					else events[occurrence.event] = true;
				});
				Server.updated = new Date(0); // the round's own state follows on the next server loop
				broadcast_e();
			},
			function (error) {
				// Not saved, so not started: the next tick tries again inside the occurrence's window.
				log_trace("event schedule save", error);
				due.forEach(function (occurrence) {
					delete occurrence.starting;
					delete occurrence.started;
					occurrence.status = "scheduled";
				});
			},
		);
	}
	schedule.state().occurrences.forEach(function (occurrence) {
		if (
			occurrence.status == "live" &&
			!occurrence.starting &&
			!events[occurrence.event] &&
			now - occurrence.started > 5000
		) {
			schedule.finish(occurrence.event, now);
			change = true;
		}
	});
	if (change) {
		Server.updated = new Date(0); // saved on the next server loop
		broadcast_e();
	}
}

var anniversary_controller = null;
function anniversary_is_active() {
	return events.anniversary === true;
}

function anniversary_reachable(player) {
	const map = G.maps[player.map];
	if (!map || map.instance || is_in_pvp(player, true) || !map.spawns || !map.spawns[0] || !G.geometry[player.map])
		return false;
	const start = map.spawns[0];
	// A direct walk from a public arrival point is a conservative, bounded proof
	// of reachability. It excludes isolated terrain without starting a path search.
	if (Math.hypot(player.x - start[0], player.y - start[1]) > 600) return false;
	return can_move({
		map: player.map,
		x: start[0],
		y: start[1],
		going_x: player.x,
		going_y: player.y,
		base: player.base,
	});
}

function anniversary_state() {
	if (!anniversary_controller)
		anniversary_controller = anniversary_rules.createEvent({
			players: () => Object.values(players),
			active: anniversary_is_active,
			reachable: anniversary_reachable,
			realm: region + " " + server_name,
			homeRealm: region + server_name,
			addCondition: add_condition,
			resend,
			distance,
		});
	return anniversary_controller;
}

function anniversary_deliver(player, names, bonus) {
	const reward = { items: names.map((name) => create_new_item(name)) };
	// Use the normal prize roller with base odds, unaffected by Luck or hardcore reweighting.
	if (bonus) chest_exchange(reward, D.drops[bonus]);
	// add_item already retains overflow items; no reward is discarded for a full bag.
	for (const item of reward.items) add_item(player, item, { announce: false });
	const jar = reward.items.find((item) => item.name === "cxjar" && item.data === "ikissyou");
	const jarName = jar && G.skills.ikissyou.name + " " + G.items.cxjar.name;
	if (jar && !player.stealth)
		broadcast(
			"server_message",
			localization.message(
				"server.server_message.received_an",
				{ player: String(player.name), jarName: String(jarName) },
				{ color: "#85C76B", type: "server_received", item: cache_item(jar), name: player.name },
			),
		);
	player.socket.emit(
		"game_log",
		localization.message(
			"server.game_log.received",
			{ item: String(names.map((name) => G.items[name].name).join(" + ")), value: String(jar ? " + " + jarName : "") },
			{ color: "#E6AE3F" },
		),
	);
	resend(player, "reopen+nc+inv");
}

function anniversary_tick() {
	const active = anniversary_is_active(),
		instance = instances.main;
	const definition = G.npcs.anniversary_baker;
	if (instance && definition) {
		const key = NPC_prefix + definition.name,
			npc = instance.players[key];
		if (active && !npc) {
			const entry = (G.maps.main.seasonal_npcs || []).find((entry) => entry.id === "anniversary_baker");
			if (entry) {
				npcs.anniversary_baker = instance.players[key] = create_npc(definition, entry, instance);
				instance.npcs++;
			}
		} else if (active && npc && npc.def !== definition) {
			npc.def = definition;
			npc.skin = definition.skin;
			npc.cx = definition.cx || {};
			npc.u = true;
			npc.cid++;
		} else if (!active && npc) {
			remove_live_npc(instance, "anniversary_baker");
		}
	}
	const before = E.anniversary,
		next = anniversary_state().tick();
	if (next) E.anniversary = next;
	else delete E.anniversary;
	for (const player of Object.values(players)) {
		if (player.dc || player.npc || player.is_npc || !player.socket) continue;
		const previous = player.anniversary,
			status = anniversary_state().visitStatus(player);
		if (JSON.stringify(previous || null) === JSON.stringify(status)) continue;
		player.anniversary = status;
		resend(player, "u+cid");
		// Explain a withheld or lost Visit once, not on every event tick.
		if (status && status.round !== null && ["realmfatigue", "hopsickness", "merchant_home"].includes(status.reason)) {
			player.socket.emit(
				"game_log",
				localization.message("interface.anniversary_status." + status.reason, {}, { color: "gray" }),
			);
		}
	}
	if (JSON.stringify(before) !== JSON.stringify(next || undefined)) {
		if (next && next.live && (!before || before.round !== next.round || before.id !== next.id)) {
			broadcast(
				"server_message",
				localization.message(
					"server.server_message.find_in_use_your_anniversary_visit_to_send_a_kiss_for_a",
					{ target: String(next.target), map: String(G.maps[next.map].name) },
					{ color: "#E6AE3F" },
				),
			);
		}
		broadcast_e();
	}
}

function event_loop() {
	try {
		anniversary_tick();
		season_end_logic();
		var c = new Date();
		var ch = (c.getUTCHours() + 24 + E.schedule.time_offset) % 24;
		var change = false;
		if (ch >= 0 && ch <= 5) {
			E.schedule.night = true;
		} else {
			E.schedule.night = false;
		}

		event_schedule_tick(c.getTime());

		if (events.halloween) {
			var s = get_monster("slenderman");
			if (s) {
				var should_warp = false;
				for (var id in projectiles) {
					if (projectiles[id].target == s) {
						should_warp = true;
					}
				}
				if (!s.last_jump || msince(s.last_jump) > 2) {
					should_warp = true;
				}
				if (!should_warp)
					for (var name in instances[s.in].players) {
						var player = instances[s.in].players[name];
						if (p || (!player.s.invis && distance(player, s) < 600)) {
							should_warp = true;
							break;
						}
					}
				if (should_warp) {
					remove_entity_emit(s, "disappear", { id: s.id });
					delete instances[s.in].monsters[s.id];
					s.oin = s.in = s.map = random_one(["spookytown", "halloween", "cave"]);
					instances[s.in].monsters[s.id] = s;
					var pl = random_place(s.map);
					s.moving = false;
					s.abs = true;
					s.map_def.boundary = [pl.x, pl.y, pl.x, pl.y];
					s.map_def.i = s.map;
					s.x = pl.x;
					s.y = pl.y;
					s.u = true;
					s.cid++;
					s.last_jump = new Date();
				}
			}
		}

		if (monster_c.tiger) {
			var m = get_monster("tiger");
			var ps = [];
			for (var id in players) {
				ps.push(players[id]);
			}
			var player = random_one(ps);
			var spot = null;
			var p = false;
			for (var id in projectiles) {
				if (projectiles[id].target == m && projectiles[id].attack > 999) {
					p = true;
				}
			}
			if (p || Math.random() < 0.01) {
				if (player) {
					spot = safe_xy_nearby(player.map, player.x, player.y);
				}
				if (
					m &&
					player &&
					player.in == player.map &&
					spot &&
					!G.maps[player.map].mount &&
					!player.s.hopsickness &&
					player.p.home == region + server_name
				) {
					remove_entity_emit(m, "disappear", { id: m.id });
					delete instances[m.in].monsters[m.id];
					m.oin = m.in = m.map = player.map;
					instances[m.in].monsters[m.id] = m;
					m.moving = false;
					m.abs = true;
					m.x = spot.x;
					m.y = spot.y;
					m.map_def.boundary = [m.x, m.y, m.x, m.y];
					m.map_def.i = m.map;
					m.u = true;
					m.cid++;
					m.last_jump = new Date();
				}
			}
		}
		witch_cipher_tick();
		graveyard_tick();
		trick_or_treat_tick();

		["crabxx", "franky", "icegolem", "horseman"].forEach(function (name) {
			if (events[name]) {
				var monster = get_monster(name);
				if (!monster && monster_c[name]) {
					return;
				} // irregular move
				if (!timers[name]) {
					timers[name] = future_s(G.events[name].duration);
					spawn_special_monster(name);
				} else if (c > timers[name] && (!monster || !monster.last.attacked || ssince(monster.last.attacked) > 20)) {
					if (monster) {
						remove_monster(monster, { method: "disappear" });
					}
					broadcast(
						"notice",
						localization.message("server.notice.event_is_over", { monster: String(G.monsters[name].name) }),
					);
					events[name] = false;
					change = true;
					delete E[name];
					delete timers[name];
				} else {
					var monster = get_monster(name);
					if (!monster) {
						broadcast(
							"notice",
							localization.message("server.notice.has_been_defeated", { monster: String(G.monsters[name].name) }),
						);
						events[name] = false;
						change = true;
						delete E[name];
						delete timers[name];
					} else {
						if (!E[name]) {
							change = true;
						}
						E[name] = {
							live: true,
							map: monster.map,
							hp: monster.hp,
							max_hp: monster.max_hp,
							target: monster.target,
							x: monster.x,
							y: monster.y,
							end: timers[name],
						};
						if (name == "crabxx") {
							var big = get_monster("crabx");
							if (monster && big && !monster["1hp"]) {
								monster["1hp"] = true;
								monster.s = {};
								monster.cid++;
								monster.u = true;
							} else if (monster && !big && monster["1hp"]) {
								monster["1hp"] = false;
								monster.cid++;
								monster.u = true;
							}
						}
					}
				}
			}
		});

		if (events.goobrawl) {
			if (!timers.goobrawl) {
				timers.goobrawl = future_s(G.events.goobrawl.duration);
				E.goobrawl = { end: timers.goobrawl };
				change = true;
				//create_instance("goobrawl","goobrawl",{event:true});
				// collect_signups("goobrawl");
				broadcast("notice", localization.message("server.notice.goo_brawl_has_begun", {}));
			} else if (c > timers.goobrawl) {
				events.goobrawl = false;
				delete E.goobrawl;
				delete timers.goobrawl;
				change = true;
				//destroy_instance("goobrawl");
				broadcast("notice", localization.message("server.notice.goo_brawl_is_over_hope_you_had_fun", {}));
			} else if (instances.goobrawl && Object.keys(instances.goobrawl.monsters).length < 6 && Math.random() < 0.3) {
				if (Math.random() < 0.01) {
					var data = clone(G.maps.goobrawl.monsters[0]);
					data.type = "rgoo";
					var m = new_monster("goobrawl", data);
					//m.s.filter={ms:9999999,name:"scale",scale:2};
				} else {
					var data = clone(G.maps.goobrawl.monsters[0]);
					data.type = "bgoo";
					var m = new_monster("goobrawl", data);
					m.skin = random_one(["goo0", "goo1", "goo2", "goo3", "goo4", "goo5", "goo6"]);
					// m.drops=[[0.5,"funtoken"]];
					m.u = true;
					m.cid++;
				}
			}
		}

		if (gameplay == "hardcore" && ssince(timers.hardcore) > 64) {
			timers.hardcore = new Date();
			for (var id in instances.woffice.players) {
				var player = instances.woffice.players[id];
				var gold = 480000;
				player.gold += gold;
				player.socket.emit(
					"game_log",
					localization.message("server.game_log.received_gold", { amount: String(to_pretty_num(gold)) }),
				);
				player.socket.emit("disappearing_text", {
					message: "+" + gold,
					x: player.x,
					y: player.y - 32,
					args: { color: "+gold", size: "large" },
				});
				resend(player, "reopen");
			}
		}

		if (events.goldenbat && stats.kills.bat > edges.next_goldenbat) {
			edges.next_goldenbat += parseInt(events.goldenbat * Math.random());
			spawn_special_monster("goldenbat");
		}

		if (events.goldenbot && stats.kills.targetron + stats.kills.sparkbot > edges.next_goldenbot) {
			edges.next_goldenbot += parseInt(events.goldenbot * Math.random());
			spawn_special_monster("goldenbot");
		}

		if (events.cutebee && stats.kills.bee > edges.next_cutebee) {
			edges.next_cutebee += parseInt(events.cutebee * Math.random());
			spawn_special_monster("cutebee");
		}

		// One of each rare variant at a time: an unkilled 2M+ HP variant should not pile up on its farm.
		[
			["manyeye", "oneeye"],
			["mimic", "kobold"],
			["paledino", "odino"],
		].forEach(function (v) {
			if (events[v[0]] && stats.kills[v[1]] > edges["next_" + v[0]]) {
				edges["next_" + v[0]] += parseInt(events[v[0]] * Math.random());
				if (!monster_c[v[0]]) spawn_special_monster(v[0]);
			}
		});

		if (!events.holidayseason && events.snowman && !monster_c.snowman) {
			if (!timers.snowman) {
				timers.snowman = future_s(events.snowman * 60);
			} else if (timers.snowman && c > timers.snowman) {
				timers.snowman = 0;
				spawn_special_monster("snowman");
			}
		}

		var eventmap = [
			["halloween", "mrpumpkin"],
			["halloween", "mrgreen"],
			["halloween", "slenderman", true],
			["holidayseason", "grinch"],
			["holidayseason", "snowman"],
			["lunarnewyear", "dragold"],
			//["lunarnewyear", "tiger", true],
			["valentines", "pinkgoo", true],
			["egghunt", "wabbit", true],
		];
		eventmap.forEach(function (s) {
			if (events[s[0]] && !monster_c[s[1]]) {
				if (!timers[s[1]]) {
					if (timers[s[1]] !== 0) {
						timers[s[1]] = future_s(120);
					} else {
						timers[s[1]] = future_s(G.monsters[s[1]].respawn);
					}
					E[s[1]] = { live: false, spawn: timers[s[1]] };
					broadcast_e();
				} else if (timers[s[1]] && c > timers[s[1]]) {
					timers[s[1]] = 0;
					spawn_special_monster(s[1]);
					var m = get_monsters(s[1])[0];
					var data = { live: true, map: m.map, hp: m.hp, max_hp: m.max_hp, target: m.target };
					if (!s[2]) {
						data.x = m.x;
						data.y = m.y;
					}
					E[s[1]] = data;
					broadcast_e();
				}
			}
		});
		["holidayseason", "halloween", "lunarnewyear", "valentines", "egghunt"].forEach(function (event) {
			if (events[event]) {
				E[event] = true;
			} else if (E[event]) {
				delete E[event];
			}
		});
		["snowman", "grinch", "dragold", "mrpumpkin", "mrgreen", "wabbit", "pinkgoo", "tiger"].forEach(function (type) {
			if (E[type] && !monster_c[type]) {
				delete E[type]; // [20/01/23]
				change = true;
			}
		});
		for (var name in instances) {
			for (var id in instances[name].monsters) {
				var monster = instances[name].monsters[id];
				["tiger"].forEach(function (type) {
					if (monster.type == type) {
						E[type] = { live: true, map: monster.map, hp: monster.hp, max_hp: monster.max_hp, target: monster.target };
					}
				});
				["snowman", "grinch", "dragold", "mrpumpkin", "mrgreen", "wabbit", "pinkgoo"].forEach(function (type) {
					if (monster.type == type) {
						if (!E[type]) {
							change = true;
						}
						E[type] = {
							live: true,
							map: monster.map,
							hp: monster.hp,
							max_hp: monster.max_hp,
							target: monster.target,
							x: monster.x,
							y: monster.y,
						};
					}
				});
				if (monster.type == "grinch") {
					if (instances[monster.in].paused) {
						resume_instance(instances[monster.in]);
					}

					var grinch_message = null;
					var disengage = false;

					if (Math.random() < 0.1) {
						if (monster.target && !G.monsters.grinch.good) {
							grinch_message = random_one([
								localization.message("server.grinch.come_to_papa", {}),
								localization.message("server.grinch.not_chew_toy", {}),
								localization.message("server.grinch.give_me_that", {}),
								localization.message("server.grinch.feeling", {}),
								localization.message("server.grinch.ribbons", {}),
								localization.message("server.grinch.poor", { target: monster.target }),
								localization.message("server.grinch.innie", { target: monster.target }),
							]);
						} else if (!monster.target) {
							grinch_message = random_one([
								localization.message("server.grinch.that_chew_toy", {}),
								localization.message("server.grinch.nothing_to_wear", {}),
								localization.message("server.grinch.kids_today", {}),
								localization.message("server.grinch.holiday", {}),
								localization.message("server.grinch.interaction", {}),
								localization.message("server.grinch.green", {}),
								localization.message("server.grinch.distance", {}),
							]);
						}
					}

					if (
						monster.target &&
						get_player(monster.target) &&
						get_player(monster.target).slots.chest &&
						get_player(monster.target).slots.chest.name == "xmassweater" &&
						!G.monsters.grinch.good
					) {
						grinch_message = localization.message("server.grinch.sweater", {});
						disengage = true;
					}

					if (grinch_message) {
						xy_emit(
							monster,
							"chat_log",
							Object.assign({ owner: "Grinch", id: monster.id, color: "#418343" }, grinch_message),
						);
					}

					if (!monster.target && Math.random() < 0.1 * Object.keys(players).length) {
						monster.last_attack = future_ms(1000);
						var player = random_one(players);
						if (
							(player.level < 50 && Math.random() > 0.08) ||
							(G.maps[player.map] &&
								(G.maps[player.map].safe || G.maps[player.map].instance || G.maps[player.map].irregular))
						) {
							player = null;
						}
						if (player && 0) {
							// attack everyone
							for (var pid in instances[player.in].players) {
								if (!player) {
									break;
								}
								var ally = instances[player.in].players[pid];
								if (
									ally.name != player.name &&
									!ally.npc &&
									(ally.type != "merchant" || player.type == "merchant") &&
									simple_distance(ally, player) < 500
								) {
									player = null;
									break;
								}
							}
						}
						if (player) {
							target_player(monster, player);
						}
					}
					if ((monster.target && !is_disabled(monster) && Math.random() < 0.05) || disengage) {
						stop_pursuit(monster, { force: true, cause: "disengage" });
					}
				}
			}
		}

		eventmap.forEach(function (s) {
			if (events[s[0]] && !E[s[1]]) {
				E[s[1]] = { live: false, spawn: timers[s[1]] };
				change = true;
			}
		});

		if (events.goblin) {
		}

		if (events.hide_and_seek) {
		}

		if (events.abtesting) {
			if (timers.abtesting && c > timers.abtesting) {
				var winner = "A";
				if (E.abtesting.B > E.abtesting.A) {
					winner = "B";
				}
				events.abtesting = false;
				timers.abtesting = false;
				delete E.abtesting;
				change = true;
				broadcast(
					"server_message",
					localization.message(
						"server.server_message.team_wins_hope_you_all_had_fun",
						{ winner: String(winner) },
						{ color: "#4BB6E1" },
					),
				);
				for (var id in instances.abtesting.players) {
					var player = instances.abtesting.players[id];
					var table = "abtesting";
					if (!player.team) {
						continue;
					}
					if (player.team != winner) {
						table = "abtesting_loser";
					}
					if (!player.esize) {
						socket.emit(
							"game_log",
							localization.message("server.game_log.full_inventory_unable_to_receive_a_prize", {}),
						);
						continue;
					}
					exchange(player, table);
				}
				destroy_instance("abtesting");
			} else if (!timers.abtesting) {
				timers.abtesting = future_s(G.events.abtesting.duration);
				change = true;
				timers.abtesting_start = c;
				E.abtesting = { end: timers.abtesting, signup_end: future_s(60), A: 0, B: 0, id: randomStr(5) };
				create_instance("abtesting", "abtesting", { event: true });
				collect_signups("abtesting");
				broadcast(
					"server_message",
					localization.message("server.server_message.a_b_testing_has_begun", {}, { color: "#4BB6E1" }),
				);
				// npcs.bean.s.invis={ms:999999999999}; xy_emit(npcs.bean,"disappear",{id:"Bean"});
			}
		}

		if (instances.cyberland && ssince(timers.cyberland) > 10) {
			var detected = false;
			timers.cyberland = new Date();
			for (var id in instances.cyberland.monsters) {
				var monster = instances.cyberland.monsters[id];
				if (monster.target) {
					detected = get_player(monster.target);
				}
			}
			if (detected) {
				xy_emit(
					{ in: "cyberland", map: "cyberland", x: 0, y: -100 },
					"chat_log",
					localization.message("server.chat_log.alert", {}, { owner: "mainframe", id: "mainframe" }),
				);
				for (var id in instances.cyberland.monsters) {
					var monster = instances.cyberland.monsters[id];
					if (!monster.target) {
						target_player(monster, detected);
					}
				}
			}
			if (Math.random() < 1.0 / 1600) {
				S.misc.spares.push("electronics");
				if (Math.random() < 1.0 / 1020) {
					S.misc.spares.push("networkcard");
				}
				if (S.misc.spares.length > 2000) {
					S.misc.spares.length = 2000;
				}
			}
		}

		for (var id in E.duels || {}) {
			var duel = E.duels[id];
			var instance = instances[id];
			var info = instance.info;
			var a = 0;
			var b = 0;
			if (info.seconds) {
				info.seconds--;
			}
			// console.log(info.A); console.log(info.B);
			for (var i = 0; i < info.A.length; i++) {
				var p = info.A[i];
				var player = get_player(p.name);
				//console.log(player.in+" "+player.duel.id+" "+player.rip);
				if (!player || player.in != id || !player.duel || player.rip || !player.team) {
					p.active = false;
				}
				if (p.active) {
					info.A[i] = player_to_summary(player);
					a++;
					info.A[i].active = true;
				}
			}
			for (var i = 0; i < info.B.length; i++) {
				var p = info.B[i];
				var player = get_player(p.name);
				if (!player || player.in != id || !player.duel || player.rip || !player.team) {
					p.active = false;
				}
				if (p.active) {
					info.B[i] = player_to_summary(player);
					b++;
					info.B[i].active = true;
				}
			}
			if (!info.seconds && !info.active) {
				duel.a = [];
				duel.b = [];
				info.active = true;
				info.A.forEach(function (p) {
					var player = get_player(p.name);
					if (player && p.active) {
						player.s = {};
						duel.a.push(p.name);
						resend(player, "u+cid");
					}
				});
				info.B.forEach(function (p) {
					var player = get_player(p.name);
					if (player && p.active) {
						player.s = {};
						duel.b.push(p.name);
						resend(player, "u+cid");
					}
				});
			}
			if (!a || !b) {
				var message = localization.message("server.duel.winner", { winner: duel.challenger });
				var chat = localization.message("server.duel.defeated", { winner: duel.challenger, loser: duel.vs });
				var sent = {};
				if (!a) {
					message = localization.message("server.duel.winner", { winner: duel.vs });
					chat = localization.message("server.duel.defeated", { winner: duel.vs, loser: duel.challenger });
				}
				for (var pid in instance.players) {
					sent[instance.players[pid].name] = true;
					instance.players[pid].socket.emit("game_chat", Object.assign({ color: "#47C1AE" }, message));
				}
				info.A.forEach(function (p) {
					var player = get_player(p.name);
					if (player && !sent[p.name]) {
						player.socket.emit("game_chat", Object.assign({ color: "#47C1AE" }, message));
					}
				});
				info.B.forEach(function (p) {
					var player = get_player(p.name);
					if (player && !sent[p.name]) {
						player.socket.emit("game_chat", Object.assign({ color: "#47C1AE" }, message));
					}
				});

				destroy_instance(id);

				if (!a) {
					info.B.forEach(function (p) {
						var player = get_player(p.name);
						if (player) {
							xy_emit(player, "eval", "confetti_shower(get_player('" + player.name + "'),2)");
						}
					});
				} else {
					info.A.forEach(function (p) {
						var player = get_player(p.name);
						if (player) {
							xy_emit(player, "eval", "confetti_shower(get_player('" + player.name + "'),2)");
						}
					});
				}

				if (!a && get_player(duel.vs)) {
					xy_emit(get_player(duel.vs), "game_chat", Object.assign({ color: "#47C1AE" }, chat));
				}
				if (!b && get_player(duel.challenger)) {
					xy_emit(get_player(duel.challenger), "game_chat", Object.assign({ color: "#47C1AE" }, chat));
				}

				delete E.duels[id];
				broadcast_e();
				continue;
			}
			duel.active = instance.active;
			duel.seconds = instance.seconds;
			instance_emit(id, "map_info", instance.info);
		}

		for (var e in E) {
			if ((E[e] && E[e].target) || Object.keys(E.duels || {}).length) {
				change = true;
				break;
			}
		}
		if (change) {
			broadcast_e();
		}
	} catch (e) {
		log_trace("Critical-event_loop: ", e);
	}
}

function broadcast_e(dont_send) {
	Object.assign(E.schedule, event_schedule_state().publish());
	E.event_flags = Object.assign({}, G.event_flags);
	E.event_ends = {};
	for (var season in event_ends) if (G.event_flags[season]) E.event_ends[season] = Date.parse(event_ends[season]);
	if (!dont_send) {
		broadcast("server_info", E);
	}
}

function start_event(name) {
	if (name == "goblin") {
		events.goblin = true;
	} else if (name == "goobrawl") {
		signups = {};
		events.goobrawl = 1;
		timers.goobrawl = future_s(45);
		broadcast("notice", localization.message("server.notice.goo_brawl_is_about_to_start", {}));
	} else if (name == "abtesting") {
		signups = {};
		events.abtesting = 1;
		timers.abtesting = future_s(45);
		// instances.main.players[NPC_prefix+"Bean"]=npcs.bean;
		// npcs.bean.party="abtesting"; npcs.bean.last.move=new Date();
		broadcast(
			"server_message",
			localization.message("server.server_message.a_b_testing_is_about_to_start", {}, { color: "#4BB6E1" }),
		);
	}
}

function new_worker(num) {
	var worker = new Worker(path.resolve(__dirname, "server_worker.js"), {
		workerData:
			typeof generated_worker_data === "function"
				? generated_worker_data(num)
				: { G: G, amap_data: amap_data, smap_data: smap_data },
		env: SHARE_ENV,
		execArgv: [],
	});
	worker.wnum = num;
	worker.on("message", function (data) {
		if (data.type == "monster_move") {
			var instance = instances[data.in];
			var monster = instance && instance.monsters[data.id];
			if (
				!monster ||
				instance.frozen ||
				(data.path_token !== undefined && data.path_token !== monster.zone_actor?.path_token)
			) {
				return;
			}
			monster.working = false;
			if (data.move && (data.move[2] != "bad" || (monster.bmoves || 0) < 6)) {
				if (data.move[2] == "bad") {
					monster.bmoves = (monster.bmoves || 0) + 1;
				} else {
					monster.bmoves = 0;
				}
				monster.going_x = data.move[0];
				monster.going_y = data.move[1];
				start_moving_element(monster);
			} else {
				var player = monster.target && get_player(monster.target);
				if (player) {
					if (monster.attack < 120 || distance(monster, player, true) > monster.range) {
						stop_pursuit(monster, { cause: "cant_move_smart" });
					}
				}
			}
		}
	});
	worker.on("error", function (data) {
		console.log("#W Worker error: " + JSON.stringify(data));
	});
	worker.on("exit", function (code) {
		workers[this.wnum] = new_worker(this.wnum);
	});
	return worker;
}

function init_server() {
	if (gameplay == "hardcore") {
		E = {
			rewards: {
				item8: null,
				item9: null,
				item10: null,
				item11: null,
				item12: null,
				leader: null,
				first_fvampire: null,
				first_mvampire: null,
				first_skeletor: null,
				first_stompy: null,
				first_franky: null,
				first_ent: null,
				first_wabbit: null,
				accessory5: null,
				accessory6: null,
				first_warrior_70: null,
				first_paladin_70: null,
				first_priest_70: null,
				first_mage_70: null,
				first_ranger_70: null,
				first_rogue_70: null,
				"!participation": "Every authorized account with a level 60+ character receives a participation award!",
			},
		};
		E.minutes = 340;
		if (Dev) {
			E.minutes = 12;
		}
		setInterval(hardcore_loop, 60 * 1000);
	}
	setInterval(event_loop, 1000);
	setInterval(tavern_loop, 1000);
	workers = [
		new_worker(0),
		new_worker(1),
		new_worker(2),
		new_worker(3),
		new_worker(4),
		new_worker(5),
		new_worker(6),
		new_worker(7),
	];
}

function init_server_data() {
	if (!S.dt) {
		S.dt = {};
	}
	if (!S.sold) {
		S.sold = [];
	}
	if (!S.found) {
		S.found = [];
	}
	if (!S.gold) {
		S.gold = 0;
	}
	if (!S.cash) {
		S.cash = 0;
	}
	if (!S.logs) {
		S.logs = { donate: [], dice: [] };
	}
	if (!S.misc) {
		S.misc = { spares: ["electronics"] };
	}
	["sold", "found"].forEach(function (store) {
		for (var i = S[store].length - 1; i >= 0; i--) {
			if (
				!S[store][i].name ||
				!G.items[S[store][i].name] ||
				S[store][i].name == "cxjar" ||
				G.items[S[store][i].name].cash
			) {
				S[store].splice(i, 1);
			}
		}
	});
	for (var i = 0; i < S.sold.length; i++) {
		csold[i] = cache_item(S.sold[i], true);
	}
	for (var i = 0; i < S.found.length; i++) {
		cfound[i] = cache_item(S.found[i], true);
	}
	if (!S.ugrace) {
		S.ugrace = [];
		S.cgrace = [];
		for (var i = 0; i < 25; i++) {
			S.ugrace[i] = 24;
			S.cgrace[i] = 24;
		}
	}
}

function get_monsters(type) {
	var l = [];
	for (var name in instances) {
		for (var id in instances[name].monsters) {
			var monster = instances[name].monsters[id];
			if (monster.type == type) {
				l.push(monster);
			}
		}
	}
	return l;
}

function get_monster(type) {
	return get_monsters(type)[0];
}

function add_item_property(item, prop) {
	if (prop == "legacy") {
		return;
	}
	if (!item.ps) {
		item.ps = [];
	}
	if (item.p && !in_arr(item.p, item.ps)) {
		item.ps.push(item.p);
	} // backwards compatibility
	if (!in_arr(prop, item.ps)) {
		item.ps.push(prop);
	}
	item.p = prop;
}

function set_frozen_strength(condition) {
	var def = G.conditions.frozen;
	var strength = condition.full_ms > 0 ? 1 : condition.monster_strength;
	strength = Number.isFinite(strength) ? max(0, min(1, strength)) : 1;
	condition.speed = def.speed * strength;
	condition.frequencym = strength === 1 ? def.frequencym : 1 - (1 - def.frequencym) * strength;
}

function decay_frozen(condition, ms) {
	if (!(condition.full_ms > 0)) return false;
	condition.full_ms = max(0, condition.full_ms - ms);
	if (condition.full_ms || condition.ms <= 0) return false;
	set_frozen_strength(condition);
	return true;
}

function add_condition(target, condition, args) {
	var def = G.conditions[condition];
	if (!def) {
		return;
	}
	if (!args) {
		args = {};
	}
	var response = { response: "condition", name: condition, cevent: true };
	var duration = args.duration || args.ms || def.duration;
	if (def.defense) {
		if (Math.random() < (target[def.defense] || 0) / 100.0) {
			return xy_emit(target, "ui", { type: condition + "_resist", id: target.id });
		}
	}
	// if (def.tag === "stun") {
	// 	if (Math.random() < (target.phresistance || 0) / 100.0) {
	// 	}
	// } else if (def.tag === "burn") {
	// 	if (Math.random() < (target.firesistance || 0) / 100.0) {
	// 		return xy_emit(target, "ui", { type: "fire_resist", id: target.id });
	// 	}
	// } else if (def.tag === "poison") {
	// 	if (Math.random() < (target.pnresistance || 0) / 100.0) {
	// 		return xy_emit(target, "ui", { type: "poison_resist", id: target.id });
	// 	}
	// } else if (def.tag === "freeze") {
	// 	if (Math.random() < (target.fzresistance || 0) / 100.0) {
	// 		return xy_emit(target, "ui", { type: "freeze_resist", id: target.id });
	// 	}
	// }
	if (duration == undefined) {
		duration = 1000;
	}
	var C = { ms: duration };
	if (condition == "poisoned" && target.pnresistance) {
		duration *= (100 - target.pnresistance) / 100.0;
	}
	if (condition == "stunned") {
		target.abs = true;
		target.moving = false;
		disappearing_text(target.socket, target, localization.message("server.floating.stun", {}), {
			xy: 1,
			size: "huge",
			color: "stun",
			nv: 1,
		});
	}
	if (condition == "frozen") {
		disappearing_text(target.socket, target, localization.message("server.floating.freeze", {}), {
			xy: 1,
			size: "huge",
			color: "freeze",
			nv: 1,
		});
	}
	if (condition == "poisoned") {
		disappearing_text(target.socket, target, localization.message("server.floating.poison", {}), {
			xy: 1,
			color: "poison",
			nv: 1,
		});
	}
	if (condition == "burned") {
		let scale = 1.0 - (target.firesistance || 0) / 100.0;
		duration = 5000;
		if (!args.attack) {
			args.attack = 1000;
		}
		if (args.divider == 3 && target.s.burned && target.s.burned.ms) {
			duration = parseInt(
				scale *
					min(
						12000,
						max(duration + 400, min(8000, duration / 4 + (50 * args.attack) / (target.s.burned.intensity + 200))),
					),
			);
		}
		C.intensity = max(
			(target.s.burned && target.s.burned.intensity) || 1,
			parseInt((scale * ((target.s.burned && target.s.burned.intensity) || 0)) / (args.divider || 3) + args.attack),
		);
		C.fid = args.fid;
		disappearing_text({}, target, localization.message("server.floating.burn", {}), {
			xy: 1,
			size: "huge",
			color: "burn",
			nv: 1,
		}); //target.is_player&&"huge"||undefined
	}
	if (condition == "woven") {
		C.s = min((target.is_monster && 20) || 5, (target.s.woven && target.s.woven.s + 1) || 1);
		C.speed = -3 * C.s;
	}
	if (target.stresistance && def && def.debuff) {
		duration *= (100 - target.stresistance) / 100.0;
	}
	if (condition === "frozen" && target.is_player) {
		var previous = target.s.frozen;
		var monster_hit = args.monster === true;
		var resistance = Number.isFinite(target.fzresistance) ? max(0, min(100, target.fzresistance)) : 0;
		// Keep the full-strength source's own lifetime when weaker monster hits refresh Frozen.
		C.full_ms = max(
			previous ? (previous.full_ms === undefined ? previous.ms : previous.full_ms) : 0,
			monster_hit ? 0 : duration,
		);
		C.monster_strength = monster_hit
			? 1 - resistance / 100
			: previous && previous.monster_strength !== undefined
				? previous.monster_strength
				: 1;
		set_frozen_strength(C);
	}
	duration = max((target.s[condition] && target.s[condition].ms) || 0, duration);
	target.s[condition] = C;
	C.ms = response.duration = duration;
	server_log(C);
	if (args.from) {
		C.f = args.from.name;
	}
	if (args.f) {
		C.f = args.f;
	}
	if (C.f) {
		response.from = C.f;
	}
	target.cid++;
	target.u = true;
	if (target.socket) {
		target.hitchhikers.push(["game_response", response]);
	}
	if (
		target.type === "rimedjinn" &&
		(condition === "stunned" ||
			condition === "deepfreezed" ||
			condition === "fingered" ||
			condition === "stoned" ||
			condition === "sleeping")
	) {
		monster_abilities.interrupt(target);
	}
	return true;
}

function consume_mp(player, mp, target) {
	var mult = 1;
	if (target && target.humanoid) {
		mult = 5;
	}
	var restore_chance = player.a.restore_mp ? player.a.restore_mp.attr0 * mult : 0;
	if (player.a.restore_mp && player.a.restore_mp.attr1) {
		// attr1 is the share (Gnomish Capacitor) that may lift the final chance to at most 20%;
		// other sources such as Mana Gloves keep their own chance, even above 20%.
		restore_chance = max(restore_chance - player.a.restore_mp.attr1 * mult, min(20, restore_chance));
	}
	if (player.a.restore_mp && Math.random() < restore_chance / 100.0) {
		player.mp += mp * 2;
		xy_emit(player, "ui", { id: player.id, type: "restore_mp", amount: mp * 2 });
	} else {
		player.mp -= (mp * (100 - (player.mp_reduction || 0))) / 100.0;
	}
	player.mp = parseInt(max(0, player.mp));
	player.mp = min(player.mp, player.max_mp);
}

// New, ack-enabled responder functions
function respond_fail({ response, place, data, ack } = {}) {
	data = data || {};
	data.response = response || "data";
	data.place = place || ls_method;
	data.failed = true;
	if (ack) {
		return ack(data);
	} else {
		return current_socket.emit("game_response", data);
	}
}

function respond_success({ response, place, data, ack } = {}) {
	data = data || {};
	if (data.success !== false) {
		data.success = true;
	}
	data.response = response || "data";
	data.place = place || ls_method;
	if (ack) {
		return ack(data);
	} else {
		return current_socket.emit("game_response", data);
	}
}

//Old non-ack responder functions
function _coerce_response_args(response, place, data) {
	if (!response) {
		response = "data";
	}
	if (is_object(response)) {
		data = response;
		response = "data";
		place = ls_method;
	}
	if (is_object(place)) {
		data = place;
		place = ls_method;
	}
	if (!data) {
		data = {};
	}
	if (!place) {
		place = ls_method;
	}
	return { response, place, data };
}

function fail_response(response, place, data) {
	return respond_fail(_coerce_response_args(response, place, data));
}

function success_response(response, place, data) {
	return respond_success(_coerce_response_args(response, place, data));
}

// Traditionally sockets with no player errors were ignored
// when a caller expects an ack we now give one though
function fail_no_player(ack) {
	if (ack) {
		return respond_fail({ response: "no_player", ack: ack });
	}
}

function consume_skill(player, name, reuse) {
	var penalty_cd = (player.s.penalty_cd && player.s.penalty_cd.ms) || 0;
	var multiplier = 1;
	//if(name=="attack" || G.skills[name].share=="attack")
	if (G.skills[name].share) {
		multiplier = G.skills[name].cooldown_multiplier || 1;
		name = G.skills[name].share;
	}
	var cooldown = G.skills[name].cooldown;
	if (reuse) {
		cooldown = G.skills[name].reuse_cooldown;
	}
	if (!cooldown) {
		return;
	}
	player.last[name] = future_ms(min(penalty_cd, 10000) + cooldown * (multiplier - 1));
	player.socket.emit("skill_timeout", {
		name: name,
		ms: min(penalty_cd, 10000) + cooldown * multiplier,
		penalty: min(penalty_cd, 10000),
	});
	// player.socket.emit("eval",{code:"skill_timeout('"+name+"',"+(min(penalty_cd,10000)+cooldown*multiplier)+")"});
}

function get_entity(name) {
	if (players[name_to_id[name]]) {
		return players[name_to_id[name]];
	}
	var l = [];
	for (var iname in instances) {
		if (instances[iname].monsters[name]) {
			return instances[iname].monsters[name];
		}
	}
	return null;
}

function get_player(name) {
	return players[name_to_id[name]];
}

function realm_broadcast(event, data) {
	data.sname = region + " " + server_name;
	servers_eval("broadcast(data.event,JSON.parse(data.data))", { event: event, data: JSON.stringify(data) });
	// broadcast(event,data);
}

function broadcast(event, data) {
	for (var i = 0; i < game_ios.length; i++) game_ios[i].emit(event, data);
	if (event == "notice" || (event == "server_message" && gameplay == "normal")) {
		var to_log = false;
		if (data.sname && data.sname != region + " " + server_name) {
			data.message += " [" + data.sname + "]";
		}
		if (event == "notice") {
			data.color = "orange";
		}
		if (
			event == "server_message" &&
			!data.event &&
			!data.nod &&
			(!data.sname || data.sname == region + " " + server_name)
		) {
			var message = data.message;
			if (data.sname) {
				message += " [" + region + " " + server_name + "]";
			}
			if (data.discord == "orange") {
				message = "```css\n[" + message + "```";
			} // no ]
			if (data.discord == "red") {
				message = "```diff\n-" + message + "```";
			}
			discord_call(message);
			to_log = true;
		}
		if (to_log) {
			(async function () {
				try {
					var srv = await get(server_id);
					if (!srv) return;
					var se_message = srv.region + " " + srv.name + ": " + data.message;
					await add_event(srv, event, ["noteworthy"], { info: { message: se_message, color: data.color || "" } });
					server_log("Server notice: " + data.message);
				} catch (e) {
					console.error("server_event error", e);
				}
			})();
		}
	}
}

function instance_emit(name, event, data) {
	var instance = instances[name] || name;
	if (gameplay == "hardcore" && event != "tavern" && event != "dice") {
		return broadcast(event, data);
	}
	for (var id in instance.players) {
		var player = instance.players[id];
		if (!player.npc) {
			player.socket.emit(event, data);
		}
	}
}

function party_emit(name, event, data, args) {
	if (!parties[name]) {
		return;
	}
	// console.log(parties[name]);
	var owners = [];
	var owner = get_player(data.owner);
	parties[name].forEach(function (player_name) {
		var player = players[name_to_id[player_name]];
		if (args && args.instance && player.in != args.instance) {
			return;
		}
		if (0 && in_arr(event, ["disappearing_text"])) {
			player.socket.emit(event, data);
		} //volatile.
		else {
			player.socket.emit(event, data);
		}
		if (event == "partym") {
			owners[player.owner] = owners[player.owner] || [];
			owners[player.owner].push(player.name);
		}
	});
	if (event == "partym" && owner) {
		(async function () {
			try {
				var entries = Object.entries(owners);
				for (var i = 0; i < entries.length; i++) {
					var owner_id = entries[i][0],
						names = entries[i][1];
					await insert({
						_id: "MS_" + random_string(29),
						created: new Date(),
						owner: owner_id,
						author: owner.owner,
						fro: owner.name,
						to: names,
						type: "party",
						info: { message: data.message },
						server: server_id,
						blobs: ["info"],
					});
				}
			} catch (e) {
				console.error("log_chat party error", e);
			}
		})();
	}
}

function leave_party(name, leaver) {
	// [10/07/18]: For a long time chased oddities around party routines that didn't make sense, yesterday I realised that .emit causes a "disconnect" to be handled right inside this function, rather than afterwards, causing the oddities and irregularities - so - after a .emit, there's no guarantee that the player will still be there
	var newparty = [];
	var oldparty = parties[name];
	if (!oldparty) {
		leaver.party = null;
		console.log("#X NO PARTY " + name);
		return;
	} // Don't know the cause, maybe a disconnect triggering on the accept routines? [12/07/18]
	parties[name].forEach(function (player_name) {
		var player = players[name_to_id[player_name]];
		if (!player) {
			console.log("#X SHOULD'VE FOUND " + player_name);
			return;
		}
		player.party = null;
		if (leaver.name != player.name) {
			newparty.push(player_name);
		}
	});
	delete parties[name];
	if (newparty.length >= 2) {
		parties[newparty[0]] = newparty;
	}
	if (newparty.length < 2) {
		if (newparty.length) {
			var player = players[name_to_id[newparty[0]]];
			if (!player) {
				console.log("#X SHOULD'VE FOUND2 " + newparty[0]);
			} else {
				player.party = null;
			}
		}
	} else {
		newparty.forEach(function (player_name) {
			var player = players[name_to_id[player_name]];
			if (!player) {
				console.log("#X SHOULD'VE FOUND3 " + newparty[0]);
				return;
			}
			player.party = newparty[0];
		});
	}
	// Moved the socket routine to the end, after all party changes are made [10/07/18]
	oldparty.forEach(function (player_name) {
		var player = players[name_to_id[player_name]];
		if (!player || player.name == leaver.name) {
			return;
		}
		newparty = (newparty && parties[newparty[0]]) || []; // During these .socket.emit's, "disconnect"'s happen, the parties can become empty, and party_to_client fails [21/08/18]
		player.socket.emit(
			"party_update",
			localization.message(
				"server.party.left",
				{ player: leaver.name },
				{
					leave: 1,
					list: newparty.length >= 2 && newparty,
					party: (newparty.length >= 2 && party_to_client(newparty[0])) || {},
				},
			),
		);
		resend(player, "nc+u+cid");
	});
}

function delete_observer(socket) {
	var observer = observers[socket.id];
	delete observers[socket.id];
	if (observer && instances[observer.in]) delete instances[observer.in].observers[observer.id];
}

function send_all_xy(observer, args) {
	var data = { players: [], monsters: [], type: "all", in: observer.in, map: observer.map };
	var instance = instances[observer.in];
	var previous = observer.seen;
	var seen = (observer.seen = Object.create(null));
	if (instance) {
		for (var id in instance.players) {
			var player = instance.players[id];
			if (!player.dead && !is_invis(player) && within_xy_range(observer, player)) {
				data.players.push(player_to_client(player, 1));
				seen[player.id] = 1;
			}
		}
		for (var id in instance.monsters) {
			var monster = instance.monsters[id];
			if (!monster.dead && !is_invis(monster) && within_xy_range(observer, monster)) {
				data.monsters.push(monster_to_client(monster));
				seen[monster.id] = 1;
			}
		}
	}
	// #performance spree [26/09/26]: a full refresh re-baselines seen - whatever the client held that isn't in the new set gets a disappear
	// the same event browsers and Mainframe already handle, sent before the snapshot (inside new_map too)
	for (var id in previous) {
		if (!seen[id] && id !== observer.id) observer.socket.emit("disappear", { id: id, outside: true });
	}
	observer.xy_resync = false;
	observer.last_upush = [observer.x, observer.y];
	observer.last_ux = observer.x;
	observer.last_uy = observer.y;
	if (observer.moving && mode.xyinf) data.xy = { x: observer.x, y: observer.y };
	if (args && args.raw) return data;
	if (instance) observer.socket.emit("entities", data);
}

// #performance spree [26/09/26]: xy_emit sends one identical payload to many sockets - a room broadcast is encoded once per endpoint instead of once per socket
// every socket sits in a room named by its id, so the exact recipient list still applies
function collect_fanout(fanout, player) {
	var socket = player.socket;
	if (!socket || !socket.id || !socket.connected) {
		// false_socket and anything already gone keep the old direct-emit behaviour
		if (socket && socket.emit) fanout = fanout || { direct: [], byServer: null };
		if (socket && socket.emit) fanout.direct.push(socket);
		return fanout;
	}
	fanout = fanout || { direct: [], byServer: null };
	fanout.byServer = fanout.byServer || [];
	var index = socket.al_server_index || 0;
	(fanout.byServer[index] = fanout.byServer[index] || []).push(socket.id);
	return fanout;
}

function emit_fanout(fanout, event, data) {
	if (!fanout) {
		return;
	}
	for (var i = 0; i < fanout.direct.length; i++) fanout.direct[i].emit(event, data);
	if (!fanout.byServer) {
		return;
	}
	for (var index = 0; index < fanout.byServer.length; index++) {
		var ids = fanout.byServer[index];
		if (!ids || !ids.length) {
			continue;
		}
		game_ios[index].to(ids).emit(event, data);
	}
}

function xy_emit(entity, event, data, must) {
	var x = entity.x;
	var y = entity.y;
	var owners = {};
	// same recipients as before, one encode instead of one per socket (collect_fanout) [26/09/26]
	var fanout = null;
	for (var id in instances[entity.in].players) {
		var player = instances[entity.in].players[id];
		if (player.npc) {
			continue;
		}
		if (
			(player.x - player.vision[0] < x &&
				x < player.x + player.vision[0] &&
				player.y - player.vision[1] < y &&
				y < player.y + player.vision[1]) ||
			player.id == must
		) {
			if (event == "light" && (player.type == "rogue" || player.s.invis) && distance(player, entity) < 300) {
				player.last.invis = new Date();
				delete player.s.invis;
				player.socket.emit("light", { name: data.name, affected: 1 });
				resend(player, "u");
			} else if ((event == "upgrade" || event == "ui") && entity.name != player.name) {
				fanout = collect_fanout(fanout, player);
			} //volatile. [02/02/18]
			else {
				fanout = collect_fanout(fanout, player);
				if (event == "chat_log" && data.p) {
					owners[player.owner] = owners[player.owner] || [];
					owners[player.owner].push(player.name);
				}
			}
			// else if(!data.nv && in_arr(event,["disappearing_text","upgrade"])) player.socket.emit(event,data); //volatile.
		}
	}
	for (var id in instances[entity.in].observers) {
		var player = instances[entity.in].observers[id];
		if (
			player.x - player.vision[0] < x &&
			x < player.x + player.vision[0] &&
			player.y - player.vision[1] < y &&
			y < player.y + player.vision[1]
		) {
			fanout = collect_fanout(fanout, player);
		}
	}
	emit_fanout(fanout, event, data);
	if (event == "chat_log" && data.p) {
		(async function () {
			try {
				var entries = Object.entries(owners);
				for (var i = 0; i < entries.length; i++) {
					var owner_id = entries[i][0],
						names = entries[i][1];
					await insert({
						_id: "MS_" + random_string(29),
						created: new Date(),
						owner: owner_id,
						author: entity.owner,
						fro: entity.name,
						to: names,
						type: "ambient",
						info: { message: data.message },
						server: server_id,
						blobs: ["info"],
					});
				}
			} catch (e) {
				console.error("log_chat ambient error", e);
			}
		})();
	}
}

// bytes waiting on a socket - engine.io's writeBuffer too, packets queue there while the transport isn't writable (and for polling) [26/09/26]
function socket_backlog(socket, limit) {
	var conn = socket && socket.conn;
	if (!conn) return 0;
	var bytes = conn.transport?.socket?.bufferedAmount || 0;
	for (var packet of conn.writeBuffer || []) {
		var data = packet.data;
		bytes += 1 + (typeof data === "string" ? Buffer.byteLength(data) : data?.byteLength || 0);
		if (limit !== undefined && bytes > limit) break;
	}
	return bytes;
}

// #performance spree [26/09/26]: the phantom entities fix - xy_emit only told whoever could see the entity right now, a client whose copy had drifted never heard it was gone
// now: everyone who was sent it (player.seen, any instance - a player who walked into a cave still holds what it saw outside) + everyone who can see it, once each
function remove_entity_emit(entity, event, data, args) {
	var id = entity.id;
	var instance = instances[entity.in];
	var quiet = args && args.quiet; // only tell clients that were told; no vision-scoped broadcast
	var tables = [players, observers];
	for (var t = 0; t < tables.length; t++) {
		var table = tables[t];
		for (var key in table) {
			var observer = table[key];
			if (!observer || observer.is_npc || observer.npc || !observer.socket) {
				continue;
			}
			var knew = observer.seen && observer.seen[id];
			if (knew) {
				delete observer.seen[id];
			}
			if (!knew && (quiet || observer.in != entity.in || !within_xy_range(observer, entity))) {
				continue;
			}
			observer.socket.emit(event, data);
		}
	}
	// NPCs are entities too, and they live in instance.players rather than the global table
	if (instance && !quiet) {
		for (var nkey in instance.players) {
			var npc = instance.players[nkey];
			if (!npc.is_npc || !npc.seen || !npc.seen[id]) {
				continue;
			}
			delete npc.seen[id];
		}
	}
}

function xy_u_logic(element) {
	// sets .u so updates are sent - this element might enter someone's vision
	var u = false;

	if (!element.last_u) {
		u = true;
	} else if (abs(element.last_u[0] - element.x) > B.u_boundary) {
		u = true;
	} else if (abs(element.last_u[1] - element.y) > B.u_boundary) {
		u = true;
	}

	if (u) {
		element.last_u = [element.x, element.y];
		element.u = true;
	}
}

function xy_upush_logic(element) {
	// sets .push so new entities in that area are pushed to the user/element
	var u = false;

	if (!element.last_upush) {
		element.last_upush = [element.x, element.y];
		return;
	} else if (abs(element.last_upush[0] - element.x) > B.u_vision) {
		u = true;
	} else if (abs(element.last_upush[1] - element.y) > B.u_vision) {
		u = true;
	} else if (!element.moving) {
		// arrival - even a short trip back can make the client drop entities locally, sweep so they're resent [26/09/26]
		u = true;
	}

	if (u) {
		element.push = element.last_upush;
		element.last_upush = [element.x, element.y];
	}
}

// appengine_call removed - all calls replaced with direct MongoDB operations

function discord_call(message, character_name) {
	if (gameplay == "hardcore" || gameplay == "test") {
		return;
	}
	if (Dev) {
		return server_log("Discord: " + message);
	}
	if (character_name) return discord_relay.chat(character_name, message);
	return discord_relay.event(message);
}

function server_log(message, important) {
	if (Dev || important) {
		if (message && (message + "").indexOf("SEVERE") != -1) console.error(message);
		else console.log(message);
		if (message && (message + "").indexOf("SEVERE") != -1) {
			(async function () {
				try {
					var srv = await get(server_id);
					if (!srv) return;
					var se_message = srv.region + " " + srv.name + ": " + message;
					await add_event(srv, "notice", ["noteworthy"], { info: { message: se_message, color: "red" } });
				} catch (e) {
					console.error("server_event SEVERE error", e);
				}
			})();
		}
	}
}

function appengine_log(event, message, color) {
	if (!color) {
		color = "gray";
	}
	(async function () {
		try {
			var srv = await get(server_id);
			if (!srv) return;
			var se_message = srv.region + " " + srv.name + ": " + message;
			await add_event(srv, event, ["noteworthy"], { info: { message: se_message, color: color } });
		} catch (e) {
			console.error("appengine_log error", e);
		}
	})();
}

function disappearing_text(socket, entity, text, args) {
	var x = entity.x;
	var y = entity.y - 30;
	var d_args = {};
	if (!args) {
		args = {};
	}
	// if(!args.size) args.size=16;
	if (!args.color) {
		args.color = "";
	}

	if (args.color) {
		d_args.c = args.color;
	} // color
	if (args.s) {
		d_args.s = args.s;
	} // sound
	if (args.size) {
		d_args.sz = args.size;
	}
	if (args.from) {
		d_args.from = args.from;
	} // for d_text + .evade + d_line
	var data = Object.assign({}, text && typeof text === "object" && text.phrase ? text : { message: text }, {
		x: x,
		y: y,
		id: entity.id,
		args: d_args,
	});

	if (args.xy && args.nv) {
		data.nv = 1;
		xy_emit(entity, "disappearing_text", data);
	} else if (args.xy) {
		xy_emit(entity, "disappearing_text", data);
	} else if (args.party) {
		party_emit(args.party, "disappearing_text", data, { map: args.map });
	} else {
		socket.emit("disappearing_text", data);
	} // volatile.
}

function magiport_someone(pulled, player) {
	if (!generated_magiport_allowed(pulled, player)) return false;
	var spot = random_one([
		[-10, 16],
		[10, 16],
		[10, -16],
		[-10, -16],
		[0, -24],
		[-20, -32],
		[20, 32],
		[-20, 32],
		[20, -32],
	]);
	var spot = safe_xy_nearby(player.map, player.x + spot[0], player.y + spot[1]);
	if (!spot) {
		return false;
	}
	pulled.s.magiport = { ms: 400 };
	pulled.s.magiport.x = spot.x;
	pulled.s.magiport.y = spot.y;
	pulled.s.magiport.f = player.name;
	pulled.s.magiport.in = player.in;
	pulled.s.magiport.map = player.map;
	if (player.party == pulled.party) {
		player.pdps += 2000;
	}
	resend(pulled, "u+cid");
	return true;
}

function exchange(player, name, args) {
	if (!args) {
		args = {};
	}
	var socket = player.socket;
	var done = false;
	var outcome = { success: true };
	var total = 0;
	var current = 0;
	var table = D.drops[name];
	var bonus = !is_array(name) && D.drops[name + "_bonus"];
	if (is_array(name)) {
		table = name;
		name = args.name;
	}
	if (name.startsWith("cosmo")) {
		table = clone(table);
		table.forEach(function (drop) {
			if (player.p.acx[drop[2]]) {
				drop[0] /= 10 ** player.p.acx[drop[2]];
			}
		});
		console.log(table);
	}
	table.forEach(function (drop) {
		total += drop[0];
	});
	var result = Math.random() * total;
	table.forEach(function (drop) {
		if (done) {
			return;
		}
		current += drop[0];
		if (result <= current) {
			done = true;
			if (drop[1] == "gold") {
				player.gold += drop[2];
				socket.emit(
					"game_log",
					localization.message(
						"server.game_log.received_gold",
						{ amount: String(to_pretty_num(drop[2])) },
						{ color: "gold" },
					),
				);
				if (drop[2] > 3000000 && !player.stealth) {
					broadcast(
						"server_message",
						localization.message(
							"server.server_message.received_gold",
							{ player: String(player.name), amount: String(to_pretty_num(drop[2])) },
							{ color: "gold" },
						),
					);
				}
			} else if (drop[1] == "shells") {
				add_shells(player, drop[2], name, true, "override");
			} else if (drop[1] == "empty") {
				socket.emit("game_log", localization.message("server.game_log.didn_t_receive_anything", {}));
			} else if (drop[1] == "cx" || drop[1] == "cxbundle") {
				player.p.acx[drop[2]] = (player.p.acx[drop[2]] || 0) + 1;
				socket.emit("game_response", {
					response: "cx_new",
					acx: player.p.acx,
					name: drop[2],
					from: name,
					bundle: drop[1] == "cxbundle",
				});
			} else if (drop[1] == "open") {
				//switch (args.phrase) {
				//	case "Fished":
				//		args.phrase = `Fished ${drop[2]} and got`;
				//		break;
				//	case "Mined":
				//		args.phrase = `Mined ${drop[2]} and got`;
				//		break;
				//}
				outcome = exchange(player, drop[2], args);
			} else {
				for (var copy = 0; copy < (G.items[drop[1]].s ? 1 : drop[2] || 1); copy++) {
					var item = create_new_item(drop[1], drop[2]);
					var prop = undefined;
					if (
						name == "glitch" &&
						(G.items[item.name].upgrade ||
							G.items[item.name].compound ||
							character_slots.includes(G.items[item.name].type))
					) {
						add_item_property(item, "glitched");
					}
					if (drop[4]) {
						add_item_property(item, drop[4]);
					}
					if (name == "glitch") {
						args.phrase = "Glitched";
					}
					if (args.v) {
						item.v = args.v;
					}
					if (drop[1] == "cxjar") {
						item.data = drop[3];
					}
					var num = add_item(player, item, { r: 1, phrase: args.phrase });
					if (outcome.reward === undefined) Object.assign(outcome, { reward: item.name, num: num });
					var item_action = args.phrase
						? { Fished: "fished", Mined: "mined", Glitched: "glitched" }[args.phrase]
						: "received";
					socket.emit(
						"game_log",
						item_action
							? item_message("server.item." + item_action, item, {}, { color: colors.server_success })
							: { message: args.phrase + " " + item_to_phrase(item), color: colors.server_success },
					);
				}
			}
		}
	});
	if (!done) {
		socket.emit("game_log", localization.message("server.game_log.didn_t_receive_anything", {}));
	}
	if (done && bonus)
		bonus.forEach(function (drop) {
			if (Math.random() < drop[0]) {
				var extra = exchange(player, [drop], { ...args, name });
				if (outcome.reward === undefined && extra.reward !== undefined) outcome = extra;
			}
		});
	return outcome;
}

function chest_exchange(chest, name) {
	var done = false;
	var total = 0;
	var current = 0;
	var table = is_array(name) ? name : D.drops[name];
	var bonus = !is_array(name) && D.drops[name + "_bonus"];
	table.forEach(function (drop) {
		total += drop[0];
	});
	result = Math.random() * total;
	table.forEach(function (drop) {
		if (done) {
			return;
		}
		current += drop[0];
		if (result <= current) {
			done = true;
			if (drop[1] == "gold") {
				chest.gold += drop[2];
			} else if (drop[1] == "shells") {
				chest.cash += drop[2];
			} else if (drop[1] == "empty") {
			} else if (drop[1] == "open") {
				chest_exchange(chest, drop[2]);
			} else if (drop[1] == "cx") {
				chest.items.push({ name: "cxjar", q: 1, data: drop[2] });
			} else {
				for (var copy = 0; copy < (G.items[drop[1]].s ? 1 : drop[2] || 1); copy++) {
					const item = create_new_item(drop[1], drop[2]);
					if (drop[1] === "cxjar") item.data = drop[3];
					if (drop[4]) add_item_property(item, drop[4]);
					chest.items.push(item);
				}
			}
		}
	});
	if (done && bonus)
		bonus.forEach(function (drop) {
			if (Math.random() < drop[0]) chest_exchange(chest, [drop]);
		});
}

var item_p_ignore = {
	grace: true,
	giveaway: true,
	gf: true,
	price: true,
	want: true,
	b: true,
	rid: true,
	list: true,
	o: true,
	oo: true,
	src: true,
};
var item_trade_p_ignore = { grace: true, o: true, oo: true, src: true };

// DOC
// .name -> key from G.items
// .level -> 9
// .stat_type -> "str"
// .p -> property
// .q -> quantity
// .m -> merchant luck
// .v -> pvp
// .l -> lock state
// .b -> block state
// .r -> rented
// .skin -> .skin override
// .charges
// .data -> free data
// .expires -> ""+(new Date())
// .gift -> gift item
// .acl -> account locked

// UPGRADE
// .p -> upgrade state #CLASH

// TRADE
// .rid
// .want -> trade offer, the item asked for in return {name, level, p, q}
// .b -> buy order #CLASH
// .r -> for rent
// .giveaway
// .list -> the list for .giveaway

function cache_item(current, trade, override) {
	if (!current) {
		return null;
	}
	var item = {};
	if (trade) {
		for (var p in current) {
			if (!item_trade_p_ignore[p]) {
				item[p] = current[p];
			}
		}
		if (!item.giveaway) {
			delete item.list;
		}
	} else {
		for (var p in current) {
			if (!item_p_ignore[p]) {
				item[p] = current[p];
			}
		}
	}
	if (override) {
		for (var p in override) {
			item[p] = override[p];
		}
	}
	return item;
}

function seen_item_matches(item, seen) {
	// seen is the item as its owner's client received it (cache_item); only the stack size may differ since
	if (!seen || typeof seen != "object" || Array.isArray(seen)) {
		return false;
	}
	var shown = cache_item(item);
	for (var p in shown) {
		if (p != "q" && JSON.stringify(shown[p]) !== JSON.stringify(seen[p])) {
			return false;
		}
	}
	for (var p in seen) {
		if (p != "q" && Object.prototype.hasOwnProperty.call(seen, p) && !Object.prototype.hasOwnProperty.call(shown, p)) {
			return false;
		}
	}
	return true;
}

function get_trade_slots(player) {
	if (player.p.stand) {
		var num = 16;
		var slots = [];
		if (player.type == "merchant" && player.level >= 80) {
			num = 30;
		} else if (player.type == "merchant" && (player.level >= 70 || player.p.stand == "cstand")) {
			num = 24;
		}
		for (var i = 1; i <= num; i++) {
			slots.push("trade" + i);
		}
		return slots;
	} else if (player.p.trades) {
		return ["trade1", "trade2", "trade3", "trade4"];
	}
	return [];
}

function reslot_player(player) {
	trade_slots.forEach(function (slot) {
		try {
			delete player.cslots[slot];
		} catch (e) {}
	});
	get_trade_slots(player).forEach(function (slot) {
		player.cslots[slot] = cache_item(player.slots[slot], 1);
	});
}

function cache_player_items(player) {
	// console.log("Cached "+player.name+"'s items");
	if (player.slots && player.slots.ring1 && player.slots.ring1.name == "tristone" && player.slots.ring1.level >= 4) {
		player.slots.ring1.name = "darktristone";
	}
	if (player.slots && player.slots.ring2 && player.slots.ring2.name == "tristone" && player.slots.ring2.level >= 4) {
		player.slots.ring2.name = "darktristone";
	}
	player.cslots = {};
	player.citems = [];
	character_slots.forEach(function (slot) {
		player.cslots[slot] = cache_item(player.slots[slot]);
	});
	for (var i = 0; i < player.items.length; i++) {
		player.citems[i] = cache_item(player.items[i]);
	}
	reslot_player(player);
}

function init_bank(player) {
	player.cuser = {};
	for (var pack in bank_packs) {
		if (!player.user[pack]) {
			continue;
		}
		player.cuser[pack] = [];
		for (var i = 0; i < player.user[pack].length; i++) {
			if (!player.user[pack][i]) {
				player.cuser[pack][i] = null;
				continue;
			}
			if (player.user[pack][i].expires) {
				player.user[pack][i].expires = new Date(player.user[pack][i].expires);
			}
			player.cuser[pack][i] = cache_item(player.user[pack][i]);
		}
	}
}

function init_bank_exit(player) {
	for (var pack in bank_packs) {
		if (!player.user[pack]) {
			continue;
		}
		if (player.user[pack].length > 42) {
			player.user[pack].length = 42;
		}
	}
}

function init_player(player) {
	var class_def = G.classes[player.type];
	player.citems = [];
	if (
		(player.slots.mainhand &&
			player.slots.offhand &&
			G.classes[player.type].doublehand[
				G.items[player.slots.mainhand.name].wtype || G.items[player.slots.mainhand.name].type
			]) ||
		(player.slots.mainhand &&
			!G.classes[player.type].mainhand[
				G.items[player.slots.mainhand.name].wtype || G.items[player.slots.mainhand.name].type
			] &&
			!G.classes[player.type].doublehand[
				G.items[player.slots.mainhand.name].wtype || G.items[player.slots.mainhand.name].type
			])
	) {
		add_item(player, player.slots.mainhand, { announce: false });
		player.slots.mainhand = null;
	}
	if (
		player.slots.offhand &&
		!G.classes[player.type].offhand[G.items[player.slots.offhand.name].wtype || G.items[player.slots.offhand.name].type]
	) {
		add_item(player, player.slots.offhand, { announce: false });
		player.slots.offhand = null;
	}
	for (var i = 0; i < player.items.length; i++) {
		if (!player.items[i]) {
			continue;
		}
		delete player.items[i].m;
		if (player.items[i].v && msince(new Date(player.items[i].v)) > 60) {
			delete player.items[i].v;
		}
		if (player.items[i].expires) {
			player.items[i].expires = new Date(player.items[i].expires);
		}
		if (!Object.keys(player.q || {}).length && player.items[i].name == "placeholder") {
			player.items[i] = null;
		}
	}
	check_slots.forEach(function (slot) {
		if (player.slots[slot] && player.slots[slot].expires) {
			player.slots[slot].expires = new Date(player.slots[slot].expires);
		}
	});
	if (player.p.item_num === undefined) {
		player.p.item_num = parseInt(Math.random() * 42);
	}
	for (var s in player.s || {}) {
		if (player.s[s] && player.s[s].last) {
			player.s[s].last = new Date(player.s[s].last);
		}
	}
	for (var dt in player.p.dt) {
		if (!is_string(player.p.dt[dt])) {
			continue;
		}
		player.p.dt[dt] = new Date(player.p.dt[dt]);
	}
	for (var id in G.skills) {
		if (G.skills[id]["class"] && G.skills[id]["class"].includes(player.type)) {
			player.last[id] = player.p.dt[id] || new Date();
			if ((G.skills[id].cooldown || G.skills[id].reuse_cooldown) > mssince(player.last[id])) {
				player.hitchhikers.push([
					"eval",
					{
						code:
							"skill_timeout('" +
							id +
							"'," +
							((G.skills[id].cooldown || G.skills[id].reuse_cooldown) - mssince(player.last[id])) +
							")",
					},
				]);
			}
		}
	}
	if (!player.skin || !T[player.skin]) {
		player.skin = class_def.looks[0][0];
		player.cx = clone(class_def.looks[0][1]);
	}
	prune_cx(player.cx || {});
	if (!player.p.acx) {
		player.p.acx = {};
		player.p.xcx = [];
	}
	if (!player.p.ap) {
		player.p.ap = {};
	} // achievement progress
	if (!player.p.achievements) {
		player.p.achievements = {};
	}
	if (player.p.mute) {
		player.mute = true;
	}
	if (player.p.role == "gm") {
		player.gm = true;
	}
	if (player.p.role) {
		player.role = player.p.role;
	}
	if (events.holidayseason && !player.p.firstbuff) {
		add_condition(player, "holidayspirit");
		player.p.firstbuff = true;
	}
	if (!player.p.ugrace || player.p.ugrace.length != 15) {
		player.p.ugrace = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
	} // first digit and some of the last aren't used [01/10/17]
	if (!player.p.cgrace || player.p.cgrace.length != 15) {
		player.p.cgrace = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
	}
	if (!player.p.ograce) {
		player.p.ograce = 0;
	}
	if (!player.p.minutes) {
		player.p.minutes = 0;
	}
	if (!player.p.stats) {
		player.p.stats = { monsters: {} };
	}
	if (!player.p.stats.exchanges) {
		player.p.stats.exchanges = {};
	}
	if (!player.p.stats.monsters_diff) {
		player.p.stats.monsters_diff = {};
	}
	if (is_array(player.cx)) {
		player.cx = {};
	}
	if (player.items.length < 42) {
		player.items.length = 42;
	}

	//if(player.s.monsterhunt && player.s.monsterhunt.sn!=region+" "+server_name) delete player.s.monsterhunt;

	for (var n in player.s) {
		if (to_number(player.s[n])) {
			player.s[n] = { ms: to_number(player.s[n]) };
		}
	}

	player.xyh = [{ x: player.x, y: player.y, map: player.map, t: new Date() }]; // xy history
	player.rid = round(Math.random() * 1000); // random number to randomise events
}

function init_player_exit(player) {
	// these are safety routines, if a bug allows the inventory to grow infinitely, this prevents item duplication possibilities [18/10/18]
	for (var id in player.q) {
		player.q[id].stale = true;
	}
	if (player.items.length > 70) {
		player.items.length = 70;
	}
	if (Object.keys(player.slots).length > 500) {
		player.slots = {};
	}
	for (var id in G.skills) {
		if (G.skills[id]["class"] && G.skills[id]["class"].includes(player.type) && player.last[id]) {
			player.p.dt[id] = player.last[id];
		}
	}
}

function push_xyh(player, x, y) {
	if (!player.xyh) {
		return;
	}
	var last = player.xyh[player.xyh.length - 1];
	var current = { x: x, y: y, map: player.map, t: new Date() };
	if (mssince(last.t) > 50 || simple_distance(last, current) > 1) {
		player.xyh.push(current);
	}
	if (player.xyh.length > 100) {
		player.xyh.shift();
	}
}

function item_name(item) {
	var def = G.items[item.name];
	var name = def.name;
	if (item.level) {
		name += " +" + item.level;
	}
	return name;
}

function startswith_an(name) {
	if (in_arr(name.toLowerCase()[0], ["a", "e", "o", "u", "i"])) {
		return true;
	}
	return false;
}

function item_to_phrase(item) {
	if (item.q && item.q > 1) {
		return G.items[item.name].name + " [x" + item.q + "]";
	}
	var prefix = "";
	if (startswith_an(G.items[item.name].name)) {
		prefix = "an ";
	} else {
		prefix = "a ";
	}
	if (item.p) {
		prefix += item.p.toTitleCase() + " ";
	}
	if (item.level) {
		return prefix + G.items[item.name].name + " +" + item.level;
	}
	return prefix + G.items[item.name].name;
}

function item_message(template, item, parameters, fields) {
	var definition = G.items[item.name];
	var form = item.q && item.q > 1 ? "many" : startswith_an(definition.name) ? "an" : "a";
	var name = definition.name;
	if (form !== "many") {
		if (item.p) name = item.p.toTitleCase() + " " + name;
		if (item.level) name += " +" + item.level;
	}
	return localization.message(
		template + "." + form,
		Object.assign({}, parameters, { item: name, quantity: item.q || 1 }),
		fields,
	);
}

function kill_message(name, type, first_person) {
	var monster = G.monsters[type];
	var article =
		monster.prefix === "the" ? "the" : monster.prefix === "" ? "none" : startswith_an(monster.name) ? "an" : "a";
	return localization.message(
		"server.kill." + (first_person ? "you" : "player") + "." + article,
		{ player: name, monster: monster.name },
		{ color: "gray" },
	);
}

function killed_message(type) {
	if (G.monsters[type].prefix === "the") {
		return "killed the " + G.monsters[type].name;
	} else if (G.monsters[type].prefix === "") {
		return "killed " + G.monsters[type].name;
	} else if (startswith_an(G.monsters[type].name)) {
		return "killed an " + G.monsters[type].name;
	} else {
		return "killed a " + G.monsters[type].name;
	}
}

function is_xy_safe_old(map, x, y) {
	var safe = true;
	if (smap_data[map] == -1) {
		return true;
	}
	[
		[0, 0],
		[0, smap_step + 1],
		[0, -smap_step - 1],
		[smap_step + 1, 0],
		[-smap_step - 1, 0],
		[0, smap_step / 2],
		[smap_step / 2, 0],
		[0, -smap_step / 2],
		[-smap_step / 2, 0],
	].forEach(function (m) {
		var data = smap_data[map][phash(x + m[0], y + m[1])];
		if (data || data === undefined) {
			safe = false;
		}
	});
	return safe;
}

function is_xy_safe(map, x, y) {
	var safe = true;
	if (smap_data[map] == -1) {
		return true;
	}
	// x=parseInt(x)-(parseInt(x)%smap_step);
	// y=parseInt(y)-(parseInt(y)%smap_step);
	[
		[0, 0],
		[0, 1],
		[0, -1],
		[1, 0],
		[-1, 0],
		[1, 1],
		[-1, 1],
		[1, -1],
		[-1, -1],
	].forEach(function (m) {
		// ,[2,2],[-2,-2],[2,-2],[-2,2]
		var data = smap_data[map][phash(x + m[0] * smap_step, y + m[1] * smap_step)];
		if (data || data === undefined) {
			safe = false;
		}
	});
	return safe;
}

function safe_xy_nearby(map, x, y) {
	var point = false;
	// if(is_xy_safe(map,x,y)) return {x:x,y:y};
	x = smap_round(x);
	y = smap_round(y);
	// [1,0],[0,1],[1,1],[-1,1],[1,-1],[-1,0],[0,-1],[-1,-1],[2,0],[0,2],[2,2],[-2,-2],[-2,0],[0,-2]
	[
		[0, 0],
		[1, 0],
		[0, 1],
		[-1, 0],
		[0, -1],
		[2, 0],
		[0, 2],
		[-2, 0],
		[0, -2],
		[3, 0],
		[0, 3],
		[-3, 0],
		[0, -3],
	].forEach(function (m) {
		if (!point && is_xy_safe(map, x + m[0] * smap_step, y + m[1] * smap_step)) {
			point = { x: x + m[0] * smap_step, y: y + m[1] * smap_step };
		}
	});
	return point;
}

function smap_round(x) {
	// for blink, port, magiport
	var x1 = parseInt(x) - (parseInt(x) % smap_step);
	var x2 = x1 + smap_step;
	if (x < 0) {
		x2 = x1 - smap_step;
	}
	if (abs(x - x1) < abs(x - x2)) {
		return x1;
	}
	return x2;
}

function phash(x, y) {
	if (x.x !== undefined) {
		y = x.y;
		x = x.x;
	}
	x = parseInt(x) - (parseInt(x) % smap_step);
	y = parseInt(y) - (parseInt(y) % smap_step);
	return x + "|" + y;
}

// Without rphash, halloween -448.0000001,-158.0000001 rounds to a corner which is a 2
function rphash(x, y) {
	if (x.x !== undefined) {
		y = x.y;
		x = x.x;
	}
	x = smap_round(x);
	y = smap_round(y);
	return x + "|" + y;
}

var smap_data = {};
var smap_step = 10;
var smap_edge = 60; // for smap_step 24, the edge was 40 - also check out access_visualize_smap.js for a visualization
// if(Dev) smap_step=24; // 10 takes toooo long [22/06/18]
var hiding_places = [];
function server_bfs(map) {
	// Older precomputed files have no map keys; keep using them until the next precompute.
	if (
		precomputed_bfs &&
		(!precomputed_bfs.map_keys || precomputed_bfs.map_keys[map] === G.maps[map].key) &&
		(!G.maps[map].collision_key || precomputed_bfs.collision?.[map] === G.maps[map].collision_key) &&
		precomputed_bfs.smap_data &&
		precomputed_bfs.smap_data[map] !== undefined &&
		precomputed_bfs.amap_data &&
		precomputed_bfs.amap_data[map] !== undefined
	) {
		smap_data[map] = precomputed_bfs.smap_data[map];
		amap_data[map] = precomputed_bfs.amap_data[map];
		return;
	}
	// A season ending on a running server puts its maps back; their ordinary grids come with the release
	var alternate = precomputed_bfs && precomputed_bfs.alternates?.[map]?.[G.maps[map].key];
	if (alternate && (!G.maps[map].collision_key || precomputed_bfs.collision?.[map] === G.maps[map].collision_key)) {
		smap_data[map] = alternate.smap_data;
		amap_data[map] = alternate.amap_data;
		return;
	}
	if (G.maps[map].no_bounds) {
		smap_data[map] = -1;
		amap_data[map] = {};
		return;
	}
	if (Dev && options.fast_sdk && !G.maps[map].generated && !(map == "level1" || map == "arena")) {
		smap_data[map] = -1;
		amap_data[map] = {};
		return;
	}
	server_bfs2(map);
	smap_data[map] = {};
	var queue = [];
	var visited = {};
	var start = 0;
	var level = 0;
	var chiding_places = [];
	function push(x, y, c) {
		x = parseInt(x) - (parseInt(x) % smap_step);
		y = parseInt(y) - (parseInt(y) % smap_step);
		var hash = phash(x, y);
		if (visited[hash] && visited[hash].l <= c) {
			return;
		}
		if (!c && !G.maps[map].pvp && !G.maps[map].instance && Math.random() < 0.01) {
			chiding_places.push([map, x, y]);
		}
		if (c == level) {
			queue.push([x, y]);
		}
		visited[hash] = { l: c, x: x, y: y };
		smap_data[map][hash] = c;
	}
	for (level = 0; level < 7; level++) {
		if (level == 0) {
			G.maps[map].spawns.forEach(function (s) {
				var x = s[0];
				var y = s[1];
				var done = false;
				x = parseInt(x) - (parseInt(x) % smap_step);
				y = parseInt(y) - (parseInt(y) % smap_step);
				var current = [x, y];
				[
					[0, 0],
					[0, smap_step],
					[0, -smap_step],
					[smap_step, 0],
					[-smap_step, 0],
				].forEach(function (m) {
					if (!done && can_move({ map: map, x: x, y: y, going_x: current[0] + m[0], going_y: current[1] + m[1] })) {
						push(current[0] + m[0], current[1] + m[1], level);
						done = true;
					}
				});
			});
		} else {
			for (var h in visited) {
				var e = visited[h];
				if (e.l == level) {
					queue.push([e.x, e.y]);
				}
			}
		}
		while (start < queue.length) {
			if (queue.length > 50000) {
				smap_data[map] = -1;
				server_log(map + " is either un-bounded or the spawn point is too close to an edge", 1);
				return;
			}
			var current = queue[start++];
			[
				[0, smap_step],
				[0, -smap_step],
				[smap_step, 0],
				[-smap_step, 0],
			].forEach(function (m) {
				if (level == 0) {
					if (
						can_move({ map: map, x: current[0], y: current[1], going_x: current[0] + m[0], going_y: current[1] + m[1] })
					) {
						push(current[0] + m[0], current[1] + m[1], level);
					} else {
						push(current[0] + m[0], current[1] + m[1], level + 1);
					}
				} else {
					push(current[0] + m[0], current[1] + m[1], level + 1);
				}
			});
		}
		if (level == 0 && 0) {
			// In the new system, 1 is safe too [01/08/18]
			for (var i = 0; i < (G.maps[map].data.x_lines || []).length; i++) {
				var current = G.maps[map].data.x_lines[i];
				push(current[0], current[1], 0);
				push(current[0], current[2], 0);
				for (var j = current[1]; j < current[2]; j += smap_step) {
					push(current[0], j, 0);
					[
						[0, smap_step],
						[0, -smap_step],
						[smap_step, 0],
						[-smap_step, 0],
					].forEach(function (m) {
						push(current[0] + m[0], j + m[1], 1);
					});
				}
			}
			for (var i = 0; i < (G.maps[map].data.y_lines || []).length; i++) {
				var current = G.maps[map].data.y_lines[i];
				push(current[1], current[0], 0);
				push(current[2], current[0], 0);
				for (var j = current[1]; j < current[2]; j += smap_step) {
					push(j, current[0], 0);
					[
						[0, smap_step],
						[0, -smap_step],
						[smap_step, 0],
						[-smap_step, 0],
					].forEach(function (m) {
						push(j + m[0], current[0] + m[1], 1);
					});
				}
			}
		}
		start = 0;
		queue = [];
	}
	if (chiding_places.length) {
		Array.prototype.push.apply(hiding_places, chiding_places);
	}
}

function amap_round(x) {
	// for blink, port, magiport
	var x1 = parseInt(x) - (parseInt(x) % amap_step);
	var x2 = x1 + amap_step;
	if (x < 0) {
		x2 = x1 - amap_step;
	}
	if (abs(x - x1) < abs(x - x2)) {
		return x1;
	}
	return x2;
}

function phash2(x, y) {
	if (x.x !== undefined) {
		y = x.y;
		x = x.x;
	}
	x = parseInt(x) - (parseInt(x) % amap_step);
	y = parseInt(y) - (parseInt(y) % amap_step);
	return x + "|" + y;
}

function rphash2(x, y) {
	if (x.x !== undefined) {
		y = x.y;
		x = x.x;
	}
	x = amap_round(x);
	y = amap_round(y);
	return x + "|" + y;
}

var amap_data = {};
var amap_step = 8;
function server_bfs2(map) {
	var base = { h: 9, v: 9, vn: 2 };
	var xmult = 1;
	var vhmult = 1;
	amap_data[map] = {}; //new Map(); - Map can't be sent to the Worker! :) [19/08/20]
	var queue = [];
	var visited = {};
	var start = 0;
	var level = 0;
	var chiding_places = [];
	function push(x, y, c) {
		x = parseInt(x) - (parseInt(x) % amap_step);
		y = parseInt(y) - (parseInt(y) % amap_step);
		var hash = phash2(x, y);
		if (visited[hash]) {
			return;
		}
		queue.push([x, y]);
		visited[hash] = 1;
	}
	G.maps[map].spawns.forEach(function (s) {
		var x = s[0];
		var y = s[1];
		var done = false;
		x = parseInt(x) - (parseInt(x) % amap_step);
		y = parseInt(y) - (parseInt(y) % amap_step);
		var current = [x, y];
		[
			[0, 0],
			[amap_step, amap_step],
			[amap_step, -amap_step],
			[-amap_step, -amap_step],
			[-amap_step, amap_step],
			[0, amap_step],
			[0, -amap_step],
			[amap_step, 0],
			[-amap_step, 0],
		].forEach(function (m) {
			if (
				!done &&
				can_move({
					map: map,
					x: x,
					y: y,
					going_x: current[0] + m[0] * xmult,
					going_y: current[1] + m[1] * xmult,
					base: base,
				})
			) {
				push(current[0] + m[0], current[1] + m[1], level);
				done = true;
			}
		});
	});
	while (start < queue.length) {
		if (queue.length > 120000) {
			amap_data[map] = {};
			server_log(map + " is either un-bounded or the spawn point is too close to an edge [server_bfs2]", 1);
			return;
		}
		var current = queue[start++];
		[
			[amap_step, amap_step],
			[amap_step, -amap_step],
			[-amap_step, -amap_step],
			[-amap_step, amap_step],
			[0, amap_step],
			[0, -amap_step],
			[amap_step, 0],
			[-amap_step, 0],
		].forEach(function (m) {
			// A discovered node already has a valid route. Rechecking every incoming
			// edge repeats the same geometry work up to eight times per node.
			if (visited[phash2(current[0] + m[0], current[1] + m[1])]) return;
			if (
				can_move({
					map: map,
					x: current[0],
					y: current[1],
					going_x: current[0] + m[0] * xmult,
					going_y: current[1] + m[1] * xmult,
					base: base,
				})
			) {
				push(current[0] + m[0], current[1] + m[1]);
			}
		});
	}
	for (var hash in visited) {
		var x = parseInt(hash.split("|")[0]);
		var y = parseInt(hash.split("|")[1]);
		var count = 0;
		[
			[amap_step, amap_step],
			[amap_step, -amap_step],
			[-amap_step, -amap_step],
			[-amap_step, amap_step],
			[0, amap_step],
			[0, -amap_step],
			[amap_step, 0],
			[-amap_step, 0],
		].forEach(function (m) {
			if (visited[x + m[0] + "|" + (y + m[1])]) {
				count += 1;
			}
		});
		if (count >= 2) {
			amap_data[map][hash] = 1;
		}
	}
	for (var hash in amap_data[map]) {
		var x = parseInt(hash.split("|")[0]);
		var y = parseInt(hash.split("|")[1]);
		var count = 0;
		[
			[amap_step, amap_step],
			[amap_step, -amap_step],
			[-amap_step, -amap_step],
			[-amap_step, amap_step],
			[0, amap_step],
			[0, -amap_step],
			[amap_step, 0],
			[-amap_step, 0],
		].forEach(function (m) {
			if (amap_data[map][x + m[0] + "|" + (y + m[1])]) {
				count += 1;
			}
		});
		amap_data[map][hash] = count;
	}
}

function can_amove(map, sx, sy, tx, ty) {
	if (!amap_data[map][amap_round(tx) + "|" + amap_round(ty)]) {
		return false;
	}

	if (sy == ty) {
		var p = (tx < sx && -1) || 1;
		var step = 8;
		for (var s = 1; s < parseInt(abs((tx - sx) / step)); s++) {
			if (!amap_data[map][amap_round(sx + p * s * step) + "|" + amap_round(ty)]) {
				return false;
			}
		}
	} else if (sx == tx) {
		var p = (ty < sy && -1) || 1;
		var step = 8;
		for (var s = 1; s < parseInt(abs((ty - sy) / step)); s++) {
			if (!amap_data[map][amap_round(tx) + "|" + amap_round(sy + p * s * step)]) {
				return false;
			}
		}
	} else {
		var len = point_distance(sx, sy, tx, ty);
		var p = (tx < sx && -1) || 1;
		var step = 5;
		for (var s = 1; s < parseInt(abs((tx - sx) / step)); s++) {
			var x = sx + p * s * step;
			var y = sy + ((ty - sy) * abs(s * step)) / abs(tx - sx);
			//console.log("x-checks: "+to_pretty_float(x)+","+to_pretty_float(y));
			if (!amap_data[map][amap_round(x) + "|" + amap_round(y)]) {
				return false;
			}
		}
		var p = (ty < sy && -1) || 1;
		var step = 5;
		for (var s = 1; s < parseInt(abs((ty - sy) / step)); s++) {
			var x = sx + ((tx - sx) * abs(s * step)) / abs(ty - sy);
			var y = sy + p * s * step;
			//console.log("y-checks: "+to_pretty_float(x)+","+to_pretty_float(y));
			if (!amap_data[map][amap_round(x) + "|" + amap_round(y)]) {
				return false;
			}
		}
	}
	return true;
}

function random_place(map) {
	var place = random_one(Object.keys(amap_data[map] || {}));
	if (!place) {
		return null;
	}
	var xy = place.split("|");
	return { x: parseInt(xy[0]), y: parseInt(xy[1]), map: map, in: map };
}

function fast_astar(args) {
	var map = args.map;
	if (!amap_data[map]) return null;
	var sx = args.sx;
	var sy = args.sy;
	var tx = args.tx;
	var ty = args.ty;
	var heap = vHeap();
	var visited = {};
	var total = 0;
	var best = 999999999999;
	var theone = null;
	var good = false;
	function hpush(cx, cy, fr, dir, bad) {
		// Callers may bound the search without changing the shared map grid.
		if (args.within && !args.within(cx, cy)) return;
		// if(visited[cx+"|"+cy]) return;
		var value = point_distance(cx, cy, tx, ty);
		var hash = cx + "|" + cy;
		if (amap_data[map][hash] < 4) {
			bad += 2;
		} else if (amap_data[map][hash] < 6) {
			bad += 1;
		} else if (amap_data[map][hash] < 8) {
			bad += 0.5;
		}
		total += 1;
		// console.log(["hpush",total,cx,cy,bad,value]);
		heap.insert({ value: value + bad * 0.25, x: cx, y: cy, bad: bad, dir: dir });
		visited[hash] = fr;
	}
	function finalise(current) {
		var dx = current.x;
		var dy = current.y;
		var path = [[dx, dy]];
		while (visited[dx + "|" + dy] && visited[dx + "|" + dy] != "start") {
			dx = visited[dx + "|" + dy].split("|");
			dy = parseInt(dx[1]);
			dx = parseInt(dx[0]);
			path.push([dx, dy]);
		}
		path.reverse();
		// path.push([tx,ty]); // Looks bad
		dx = path[0][0];
		dy = path[0][1];
		// console.log(path);
		for (
			var i = 1;
			i < path.length;
			i++ // 1ms at max [17/08/20]
		) {
			if (can_amove(map, sx, sy, path[i][0], path[i][1])) {
				dx = path[i][0];
				dy = path[i][1];
			} else {
				break;
			}
		}
		// if(!good && point_distance(sx,sy,dx,dy)<30) return null;
		return [dx, dy];
	}
	for (var step = 1; step <= 2; step++) {
		if (heap.array.length) {
			break;
		}
		[
			[0, 0, 0, 0],
			[amap_step, amap_step, 0, amap_step * 1.41],
			[amap_step, -amap_step, 1, amap_step * 1.41],
			[-amap_step, -amap_step, 2, amap_step * 1.41],
			[-amap_step, amap_step, 3, amap_step * 1.41],
			[0, amap_step, 4, amap_step],
			[0, -amap_step, 5, amap_step],
			[amap_step, 0, 6, amap_step],
			[-amap_step, 0, 7, amap_step],
		].forEach(function (m) {
			var cx = amap_round(sx + m[0] * step);
			var cy = amap_round(sy + m[1] * step);
			if (amap_data[map][cx + "|" + cy]) {
				hpush(cx, cy, "start", m[2], point_distance(sx, sy, cx, cy));
			}
		});
	}
	while (heap.array.length) {
		if (heap.array.length > 1200 || total > 4000) {
			server_log(["heap", "fast_astar"]);
			if (theone) {
				var result = finalise(theone);
				result.push("bad");
				return result;
			}
			return null;
		}
		var current = heap.removeTop();
		var dist = point_distance(current.x, current.y, tx, ty);
		var rnd = Math.random() * 100;
		// console.log([current.x,current.y,visited[current.x+"|"+current.y]]);
		if (dist < 28) {
			good = true;
			return finalise(current);
		}
		if (dist + current.bad - rnd < best) {
			best = dist + current.bad - rnd;
			theone = current;
		}
		[
			[amap_step, amap_step, 0, amap_step * 1.41],
			[amap_step, -amap_step, 1, amap_step * 1.41],
			[-amap_step, -amap_step, 2, amap_step * 1.41],
			[-amap_step, amap_step, 3, amap_step * 1.41],
			[0, amap_step, 4, amap_step],
			[0, -amap_step, 5, amap_step],
			[amap_step, 0, 6, amap_step],
			[-amap_step, 0, 7, amap_step],
		].forEach(function (m) {
			var cx = current.x + m[0];
			var cy = current.y + m[1];
			if (amap_data[map][cx + "|" + cy] && !visited[cx + "|" + cy]) {
				hpush(cx, cy, current.x + "|" + current.y, m[2], current.bad + m[3] + ((current.dir != m[2] && 0.5) || 0));
			}
		});
	}
	server_log(["no start", "fast_astar"]);
}

function fast_abfs(monster, tx, ty) {
	var map = monster.map;
	var sx = monster.x;
	var sy = monster.y;
	var start = 0;
	var last = 0;
	var queue = [];
	var visited = {};
	var best = 999999999999;
	var theone = null;
	var good = false;
	function hpush(cx, cy, fr, dir, bad) {
		var value = point_distance(cx, cy, tx, ty);
		var hash = cx + "|" + cy;
		queue[last++] = { x: cx, y: cy, bad: bad, dir: dir };
		visited[hash] = fr;
	}
	function finalise(current) {
		var dx = current.x;
		var dy = current.y;
		var path = [[dx, dy]];
		while (visited[dx + "|" + dy] && visited[dx + "|" + dy] != "start") {
			dx = visited[dx + "|" + dy].split("|");
			dy = parseInt(dx[1]);
			dx = parseInt(dx[0]);
			path.push([dx, dy]);
		}
		path.reverse();
		// path.push([tx,ty]); // Looks bad
		dx = path[0][0];
		dy = path[0][1];
		for (
			var i = 1;
			i < path.length;
			i++ // 1ms at max [17/08/20]
		) {
			if (can_amove(map, sx, sy, path[i][0], path[i][1])) {
				dx = path[i][0];
				dy = path[i][1];
			} else {
				break;
			}
		}
		if (!good && point_distance(sx, sy, dx, dy) < 30) {
			return null;
		}
		return [dx, dy];
	}
	for (var step = 1; step <= 2; step++) {
		if (last) {
			break;
		}
		[
			[sx, sy, 0, 0],
			[amap_step, amap_step, 0, amap_step * 1.41],
			[amap_step, -amap_step, 1, amap_step * 1.41],
			[-amap_step, -amap_step, 2, amap_step * 1.41],
			[-amap_step, amap_step, 3, amap_step * 1.41],
			[0, amap_step, 4, amap_step],
			[0, -amap_step, 5, amap_step],
			[amap_step, 0, 6, amap_step],
			[-amap_step, 0, 7, amap_step],
		].forEach(function (m) {
			var cx = amap_round(sx + m[0] * step);
			var cy = amap_round(sy + m[1] * step);
			if (amap_data[map][cx + "|" + cy]) {
				hpush(cx, cy, "start", m[2], point_distance(sx, sy, cx, cy));
			}
		});
	}
	while (start < last) {
		if (last - start > 1200 || last > 4000) {
			server_log(["queue", "fast_abfs"]);
			monster.bpath = (monster.bpath || 0) + 1;
			if (theone && monster.bpath < 20) {
				return finalise(theone);
			}
			return null;
		}
		var current = queue[start++];
		var dist = point_distance(current.x, current.y, tx, ty);
		var rnd = Math.random() * 100;
		if (dist < 28) {
			monster.bpath = 0;
			good = true;
			return finalise(current);
		}
		if (dist + current.bad - rnd < best) {
			best = dist + current.bad - rnd;
			theone = current;
		}
		[
			[amap_step, amap_step, 0, amap_step * 1.41],
			[amap_step, -amap_step, 1, amap_step * 1.41],
			[-amap_step, -amap_step, 2, amap_step * 1.41],
			[-amap_step, amap_step, 3, amap_step * 1.41],
			[0, amap_step, 4, amap_step],
			[0, -amap_step, 5, amap_step],
			[amap_step, 0, 6, amap_step],
			[-amap_step, 0, 7, amap_step],
		].forEach(function (m) {
			var cx = current.x + m[0];
			var cy = current.y + m[1];
			if (amap_data[map][cx + "|" + cy] && !visited[cx + "|" + cy]) {
				hpush(cx, cy, current.x + "|" + current.y, m[2], current.bad + m[3] + ((current.dir != m[2] && 0.5) || 0));
			}
		});
	}
	server_log(["no start", "fast_abfs"]);
}

function add_call_cost(socket, num, method) {
	if (!socket) {
		socket = 1;
	}
	if (is_number(socket)) {
		num = socket;
		socket = current_socket;
	}
	if (socket.socket) {
		socket = socket.socket;
	} // player
	if (!num) {
		num = 1;
	}
	if (!method) {
		method = ls_method;
	}

	while (socket.calls.length && mssince(socket.calls[0][0]) > 4000) {
		socket.calls.shift();
	} // #TODO: make one operation [27/02/23]

	if (socket.calls.length && socket.calls[socket.calls.length - 1][1] == method && num != -1) {
		socket.calls[socket.calls.length - 1][2] += num;
	} else {
		socket.calls.push([new Date(), method, num == -1 ? 1 : num]);
	}
}

function reduce_call_cost(socket, num) {
	if (!socket) {
		socket = 1;
	}
	if (is_number(socket)) {
		num = socket;
		socket = current_socket;
	}
	if (socket.socket) {
		socket = socket.socket;
	} // player
	if (!num) {
		num = 1;
	}

	if (socket.calls.length && socket.calls[socket.calls.length - 1][1] == ls_method) {
		socket.calls[socket.calls.length - 1][2] -= num;
		if (socket.calls[socket.calls.length - 1][2] <= 0) {
			socket.calls.pop();
		}
	}
}

function get_call_cost(socket) {
	if (!socket) {
		socket = current_socket;
	}
	if (socket.socket) {
		socket = socket.socket;
	} // player

	while (socket.calls.length && mssince(socket.calls[0][0]) > 4000) {
		socket.calls.shift();
	} // #TODO: make one operation [27/02/23]

	var cost = 0;
	socket.calls.forEach(function (c) {
		cost += c[2];
	});
	return cost;
}

function set_direction() {} // compatibility

function symmetricDecrypt(input, key) {
	var aesIv = crypto.createDecipheriv("aes-256-ecb", key, "");
	aesIv.setAutoPadding(false);
	var iv = Buffer.concat([aesIv.update(input.slice(0, 16)), aesIv.final()]);

	var aesData = crypto.createDecipheriv("aes-256-cbc", key, iv);
	var plaintext = Buffer.concat([aesData.update(input.slice(16)), aesData.final()]);

	return plaintext;
}

var proto = {
	nested: {
		EncryptedAppTicket: {
			fields: {
				ticketVersionNo: { type: "uint32", id: 1 },
				crcEncryptedticket: { type: "uint32", id: 2 },
				cbEncrypteduserdata: { type: "uint32", id: 3 },
				cbEncryptedAppownershipticket: { type: "uint32", id: 4 },
				encryptedTicket: { type: "bytes", id: 5 },
			},
		},
	},
};
var proto_root = protobuf.Root.fromJSON(proto);
var EncryptedAppTicket = proto_root.lookupType("EncryptedAppTicket");

function getClientIp(req) {
	//https://github.com/pbojinov/request-ip/blob/master/index.js
	// NOTE: Back in the day, we had a system called ipass - for some weird and unexplainable reason, no Node server, mainly Socket.io, can track the current IP of a client
	// So the clients needed to ping the game every 40 seconds, at a secondary, http-only handler just to get their IP - and, again, for some extremely weird reason, Node servers, don't let you just easily disconnect a client
	// Rather than auto Keep-Alive, so it had a hacky disconnect routine - all in all, decided to move this system to App Engine, while the SSL refactoring was happening [17/11/18]

	// the ipAddress we return
	var ipAddress;

	// workaround to get real client IP
	// most likely because our app will be behind a [reverse] proxy or load balancer
	var clientIp = req.headers["x-client-ip"];
	var forwardedForAlt = req.headers["x-forwarded-for"];
	var realIp = req.headers["x-real-ip"];

	// more obsure ones below
	var clusterClientIp = req.headers["x-cluster-client-ip"];
	var forwardedAlt = req.headers["x-forwarded"];
	var forwardedFor = req.headers["forwarded-for"];
	var forwarded = req.headers["forwarded"];

	// remote address check
	var reqConnectionRemoteAddress = req.connection ? req.connection.remoteAddress : null;
	var reqSocketRemoteAddress = req.socket ? req.socket.remoteAddress : null;
	var reqConnectionSocketRemoteAddress =
		req.connection && req.connection.socket ? req.connection.socket.remoteAddress : null;
	var reqInfoRemoteAddress = req.info ? req.info.remoteAddress : null;

	// x-client-ip
	if (clientIp) {
		ipAddress = clientIp;
	}

	// x-forwarded-for
	// (typically when your node app is behind a load-balancer (eg. AWS ELB) or proxy)
	else if (forwardedForAlt) {
		// x-forwarded-for may return multiple IP addresses in the format:
		// "client IP, proxy 1 IP, proxy 2 IP"
		// Therefore, the right-most IP address is the IP address of the most recent proxy
		// and the left-most IP address is the IP address of the originating client.
		// source: http://docs.aws.amazon.com/elasticloadbalancing/latest/classic/x-forwarded-headers.html
		var forwardedIps = forwardedForAlt.split(",");
		ipAddress = forwardedIps[0];
	}

	// x-real-ip
	// (default nginx proxy/fcgi)
	else if (realIp) {
		// alternative to x-forwarded-for, used by some proxies
		ipAddress = realIp;
	}

	// x-cluster-client-ip
	// (Rackspace LB and Riverbed's Stingray)
	// http://www.rackspace.com/knowledge_center/article/controlling-access-to-linux-cloud-sites-based-on-the-client-ip-address
	// https://splash.riverbed.com/docs/DOC-1926
	else if (clusterClientIp) {
		ipAddress = clusterClientIp;
	}

	// x-forwarded
	else if (forwardedAlt) {
		ipAddress = forwardedAlt;
	}

	// forwarded-for
	else if (forwardedFor) {
		ipAddress = forwardedFor;
	}

	// forwarded
	else if (forwarded) {
		ipAddress = forwarded;
	}

	// remote address checks
	else if (reqConnectionRemoteAddress) {
		ipAddress = reqConnectionRemoteAddress;
	} else if (reqSocketRemoteAddress) {
		ipAddress = reqSocketRemoteAddress;
	} else if (reqConnectionSocketRemoteAddress) {
		ipAddress = reqConnectionSocketRemoteAddress;
	} else if (reqInfoRemoteAddress) {
		ipAddress = reqInfoRemoteAddress;
	}

	// return null if we cannot find an address
	else {
		ipAddress = null;
	}

	return ipAddress;
}

function deduct_gender(player) {
	if (player.cx && player.cx.head && player.cx.head[0] == "f") {
		return "female";
	}
	return "male";
}

function safe_search(obj, phrase) {
	obj = JSON.parse(safe_stringify(obj));
	for (l1 in obj) {
		var c1 = obj[l1];
		if ((c1 && is_string(c1) && c1.indexOf(phrase) != -1) || l1.indexOf(phrase) != -1) {
			console.log(l1 + " ");
		}
		if (!is_object(c1)) {
			continue;
		}
		for (l2 in c1) {
			var c2 = c1[l2];
			if ((c2 && is_string(c2) && c2.indexOf(phrase) != -1) || l2.indexOf(phrase) != -1) {
				console.log(l1 + " " + l2);
			}
			if (!is_object(c2)) {
				continue;
			}
			for (l3 in c2) {
				var c3 = c2[l3];
				if ((c3 && is_string(c3) && c3.indexOf(phrase) != -1) || l3.indexOf(phrase) != -1) {
					console.log(l1 + " " + l2 + " " + l3);
				}
				if (!is_object(c3)) {
					continue;
				}
				for (l4 in c3) {
					var c4 = c3[l4];
					if ((c4 && is_string(c4) && c4.indexOf(phrase) != -1) || l4.indexOf(phrase) != -1) {
						console.log(l1 + " " + l2 + " " + l3 + " " + l4);
					}
					if (!is_object(c4)) {
						continue;
					}
					for (l5 in c4) {
						var c5 = c4[l5];
						if ((c5 && is_string(c5) && c5.indexOf(phrase) != -1) || l5.indexOf(phrase) != -1) {
							console.log(l1 + " " + l2 + " " + l3 + " " + l4 + " " + l5);
						}
						if (!is_object(c5)) {
							continue;
						}
						for (l6 in c5) {
							var c6 = c5[l6];
							if ((c6 && is_string(c6) && c6.indexOf(phrase) != -1) || l6.indexOf(phrase) != -1) {
								console.log(l1 + " " + l2 + " " + l3 + " " + l4 + " " + l5 + " " + l6);
							}
							if (!is_object(c6)) {
								continue;
							}
							for (l7 in c6) {
								var c7 = c6[l7];
								if ((c7 && is_string(c7) && c7.indexOf(phrase) != -1) || l7.indexOf(phrase) != -1) {
									console.log(l1 + " " + l2 + " " + l3 + " " + l4 + " " + l5 + " " + l6 + " " + l7);
								}
								if (!is_object(c7)) {
									continue;
								}
								for (l8 in c7) {
									var c8 = c7[l8];
									if ((c8 && is_string(c8) && c8.indexOf(phrase) != -1) || l8.indexOf(phrase) != -1) {
										console.log(l1 + " " + l2 + " " + l3 + " " + l4 + " " + l5 + " " + l6 + " " + l7 + " " + l8);
									}
									if (!is_object(c8)) {
										continue;
									}
									for (l9 in c8) {
										var c9 = c8[l9];
										if ((c9 && is_string(c9) && c9.indexOf(phrase) != -1) || l9.indexOf(phrase) != -1) {
											console.log(
												l1 + " " + l2 + " " + l3 + " " + l4 + " " + l5 + " " + l6 + " " + l7 + " " + l8 + " " + l9,
											);
										}
										if (!is_object(c9)) {
											continue;
										}
										for (l10 in c9) {
											var c10 = c9[l10];
											if ((c10 && is_string(c10) && c10.indexOf(phrase) != -1) || l10.indexOf(phrase) != -1) {
												console.log(
													l1 +
														" " +
														l2 +
														" " +
														l3 +
														" " +
														l4 +
														" " +
														l5 +
														" " +
														l6 +
														" " +
														l7 +
														" " +
														l8 +
														" " +
														l9 +
														" " +
														l10,
												);
											}
											if (!is_object(c10)) {
												continue;
											}
										}
									}
								}
							}
						}
					}
				}
			}
		}
	}
}

/* eslint-disable no-misleading-character-class,no-control-regex */
function strip_string(str) {
	var regexSymbolWithCombiningMarks =
		/([\0-\u02FF\u0370-\u1AAF\u1B00-\u1DBF\u1E00-\u20CF\u2100-\uD7FF\uE000-\uFE1F\uFE30-\uFFFF]|[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])([\u0300-\u036F\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF\uFE20-\uFE2F]+)/g;
	var regexLineBreakCombiningMarks =
		/[\0-\x08\x0E-\x1F\x7F-\x84\x86-\x9F\u0300-\u034E\u0350-\u035B\u0363-\u036F\u0483-\u0489\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7\u0610-\u061A\u061C\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED\u0711\u0730-\u074A\u07A6-\u07B0\u07EB-\u07F3\u0816-\u0819\u081B-\u0823\u0825-\u0827\u0829-\u082D\u0859-\u085B\u08D4-\u08E1\u08E3-\u0903\u093A-\u093C\u093E-\u094F\u0951-\u0957\u0962\u0963\u0981-\u0983\u09BC\u09BE-\u09C4\u09C7\u09C8\u09CB-\u09CD\u09D7\u09E2\u09E3\u0A01-\u0A03\u0A3C\u0A3E-\u0A42\u0A47\u0A48\u0A4B-\u0A4D\u0A51\u0A70\u0A71\u0A75\u0A81-\u0A83\u0ABC\u0ABE-\u0AC5\u0AC7-\u0AC9\u0ACB-\u0ACD\u0AE2\u0AE3\u0B01-\u0B03\u0B3C\u0B3E-\u0B44\u0B47\u0B48\u0B4B-\u0B4D\u0B56\u0B57\u0B62\u0B63\u0B82\u0BBE-\u0BC2\u0BC6-\u0BC8\u0BCA-\u0BCD\u0BD7\u0C00-\u0C03\u0C3E-\u0C44\u0C46-\u0C48\u0C4A-\u0C4D\u0C55\u0C56\u0C62\u0C63\u0C81-\u0C83\u0CBC\u0CBE-\u0CC4\u0CC6-\u0CC8\u0CCA-\u0CCD\u0CD5\u0CD6\u0CE2\u0CE3\u0D01-\u0D03\u0D3E-\u0D44\u0D46-\u0D48\u0D4A-\u0D4D\u0D57\u0D62\u0D63\u0D82\u0D83\u0DCA\u0DCF-\u0DD4\u0DD6\u0DD8-\u0DDF\u0DF2\u0DF3\u0F18\u0F19\u0F35\u0F37\u0F39\u0F3E\u0F3F\u0F71-\u0F7E\u0F80-\u0F84\u0F86\u0F87\u0F8D-\u0F97\u0F99-\u0FBC\u0FC6\u135D-\u135F\u1712-\u1714\u1732-\u1734\u1752\u1753\u1772\u1773\u180B-\u180D\u1885\u1886\u18A9\u1920-\u192B\u1930-\u193B\u1A17-\u1A1B\u1A7F\u1AB0-\u1ABE\u1B00-\u1B04\u1B34-\u1B44\u1B6B-\u1B73\u1B80-\u1B82\u1BA1-\u1BAD\u1BE6-\u1BF3\u1C24-\u1C37\u1CD0-\u1CD2\u1CD4-\u1CE8\u1CED\u1CF2-\u1CF4\u1CF8\u1CF9\u1DC0-\u1DF5\u1DFB-\u1DFF\u200C\u200E\u200F\u202A-\u202E\u2066-\u206F\u20D0-\u20F0\u2CEF-\u2CF1\u2D7F\u2DE0-\u2DFF\u302A-\u302F\u3035\u3099\u309A\uA66F-\uA672\uA674-\uA67D\uA69E\uA69F\uA6F0\uA6F1\uA802\uA806\uA80B\uA823-\uA827\uA880\uA881\uA8B4-\uA8C5\uA8E0-\uA8F1\uA926-\uA92D\uA947-\uA953\uA980-\uA983\uA9B3-\uA9C0\uAA29-\uAA36\uAA43\uAA4C\uAA4D\uAAEB-\uAAEF\uAAF5\uAAF6\uABE3-\uABEA\uABEC\uABED\uFB1E\uFE00-\uFE0F\uFE20-\uFE2F\uFFF9-\uFFFB]|\uD800[\uDDFD\uDEE0\uDF76-\uDF7A]|\uD802[\uDE01-\uDE03\uDE05\uDE06\uDE0C-\uDE0F\uDE38-\uDE3A\uDE3F\uDEE5\uDEE6]|\uD804[\uDC00-\uDC02\uDC38-\uDC46\uDC7F-\uDC82\uDCB0-\uDCBA\uDD00-\uDD02\uDD27-\uDD34\uDD73\uDD80-\uDD82\uDDB3-\uDDC0\uDDCA-\uDDCC\uDE2C-\uDE37\uDE3E\uDEDF-\uDEEA\uDF00-\uDF03\uDF3C\uDF3E-\uDF44\uDF47\uDF48\uDF4B-\uDF4D\uDF57\uDF62\uDF63\uDF66-\uDF6C\uDF70-\uDF74]|\uD805[\uDC35-\uDC46\uDCB0-\uDCC3\uDDAF-\uDDB5\uDDB8-\uDDC0\uDDDC\uDDDD\uDE30-\uDE40\uDEAB-\uDEB7]|\uD807[\uDC2F-\uDC36\uDC38-\uDC3F\uDC92-\uDCA7\uDCA9-\uDCB6]|\uD81A[\uDEF0-\uDEF4\uDF30-\uDF36]|\uD81B[\uDF51-\uDF7E\uDF8F-\uDF92]|\uD82F[\uDC9D\uDC9E\uDCA0-\uDCA3]|\uD834[\uDD65-\uDD69\uDD6D-\uDD82\uDD85-\uDD8B\uDDAA-\uDDAD\uDE42-\uDE44]|\uD836[\uDE00-\uDE36\uDE3B-\uDE6C\uDE75\uDE84\uDE9B-\uDE9F\uDEA1-\uDEAF]|\uD838[\uDC00-\uDC06\uDC08-\uDC18\uDC1B-\uDC21\uDC23\uDC24\uDC26-\uDC2A]|\uD83A[\uDCD0-\uDCD6\uDD44-\uDD4A]|\uDB40[\uDC01\uDC20-\uDC7F\uDD00-\uDDEF]/g;
	// https://github.com/mathiasbynens/strip-combining-marks/blob/master/strip-combining-marks.js
	return str
		.replace(regexLineBreakCombiningMarks, "")
		.replace(regexSymbolWithCombiningMarks, "$1")
		.replace(/[^\p{L}\p{N}\p{S}\p{P}\p{Z}]/gu, ""); // https://stackoverflow.com/a/63464318/914546
}
/* eslint-enable no-misleading-character-class,no-control-regex */

// #HARDCORE

var hardcore_done = false;
function hardcore_loop() {
	if (hardcore_done) {
		return;
	}
	var m = 0;
	for (var id in players) {
		if (players[id].level > m) {
			E.rewards.leader = players[id].name;
			m = players[id].level;
		}
	}
	if (E.minutes) {
		E.minutes -= 1;
	} else {
		hardcore_done = true;
		send_hardcore_rewards();
		shutdown_routine();
	}
	broadcast("hardcore_info", { E: E });
}

// #ACHIEVEMENTS

function send_hardcore_rewards() {
	rd = [
		["leader", "server.mail.hardcore_reward.leader", { name: "xbox", q: 1 }],
		["item8", "server.mail.hardcore_reward.item8", { name: "armorbox", q: 10 }],
		["item9", "server.mail.hardcore_reward.item9", { name: "weaponbox", q: 10 }],
		["item10", "server.mail.hardcore_reward.item10", { name: "armorbox", q: 100 }],
		["item11", "server.mail.hardcore_reward.item11", { name: "armorbox", q: 100 }],
		["item12", "server.mail.hardcore_reward.item12", { name: "scroll3", q: 1 }],
		["accessory5", "server.mail.hardcore_reward.accessory5", { name: "armorbox", q: 50 }],
		["accessory6", "server.mail.hardcore_reward.accessory6", { name: "cscroll3", q: 1 }],
		[
			"first_warrior_70",
			"server.mail.hardcore_reward.first_warrior_70",
			{ name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 },
		],
		[
			"first_paladin_70",
			"server.mail.hardcore_reward.first_paladin_70",
			{ name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 },
		],
		[
			"first_priest_70",
			"server.mail.hardcore_reward.first_priest_70",
			{ name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 },
		],
		[
			"first_mage_70",
			"server.mail.hardcore_reward.first_mage_70",
			{ name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 },
		],
		[
			"first_rogue_70",
			"server.mail.hardcore_reward.first_rogue_70",
			{ name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 },
		],
		[
			"first_ranger_70",
			"server.mail.hardcore_reward.first_ranger_70",
			{ name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 },
		],
		["first_franky", "server.mail.hardcore_reward.first_franky", { name: "brownegg", q: 1 }],
		[
			"first_stompy",
			"server.mail.hardcore_reward.first_stompy",
			{ name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 },
		],
		["first_ent", "server.mail.hardcore_reward.first_ent", { name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 }],
		[
			"first_wabbit",
			"server.mail.hardcore_reward.first_wabbit",
			{ name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 },
		],
		[
			"first_fvampire",
			"server.mail.hardcore_reward.first_fvampire",
			{ name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 },
		],
		[
			"first_mvampire",
			"server.mail.hardcore_reward.first_mvampire",
			{ name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 },
		],
		[
			"first_skeletor",
			"server.mail.hardcore_reward.first_skeletor",
			{ name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 },
		],
		["first_goo", "server.mail.hardcore_reward.first_goo", { name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 }],
	];
	rd.forEach(function (r) {
		if (E.rewards[r[0]]) {
			(async function () {
				try {
					var simplified_to = E.rewards[r[0]].toLowerCase().replace(/\s+/g, "");
					var to_char = await db.collection("character").findOne({ name: simplified_to });
					if (!to_char) return;
					var user2 = await get(to_char.owner);
					if (!user2) return;
					var rid = randomStr(50);
					await insert({
						_id: "ML_" + rid,
						created: new Date(),
						read: false,
						item: true,
						taken: false,
						fro: "mainframe",
						to: E.rewards[r[0]],
						type: "system",
						owner: [get_id(user2)],
						info: {
							message: phrase(r[1], {}, localization.normalize(user2.language) || "en"),
							subject: phrase("server.mail.hardcore_subject", {}, localization.normalize(user2.language) || "en"),
							sender: "!",
							receiver: get_id(user2),
							item: JSON.stringify(r[2]),
						},
						blobs: ["info"],
					});
				} catch (e) {
					console.error("hardcore reward mail error", e);
				}
			})();
		}
	});
	for (var id in players) {
		save_player(players[id]);
	}
	var sent = {};
	for (var id in P) {
		var p = P[id];
		if (p.auth_id && p.level >= 60 && !sent[p.auth_id]) {
			sent[p.auth_id] = true;
			(async function () {
				try {
					var simplified_to = p.name.toLowerCase().replace(/\s+/g, "");
					var to_char = await db.collection("character").findOne({ name: simplified_to });
					if (!to_char) return;
					var user2 = await get(to_char.owner);
					if (!user2) return;
					var rid = randomStr(50);
					var reward_item = JSON.stringify({ name: (Math.random() < 0.1 && "gift0") || "gift1", q: 1 });
					await insert({
						_id: "ML_" + rid,
						created: new Date(),
						read: false,
						item: true,
						taken: false,
						fro: "mainframe",
						to: p.name,
						type: "system",
						owner: [get_id(user2)],
						info: {
							message: phrase("server.mail.hardcore_participation", {}, localization.normalize(user2.language) || "en"),
							subject: phrase("server.mail.hardcore_subject", {}, localization.normalize(user2.language) || "en"),
							sender: "!",
							receiver: get_id(user2),
							item: reward_item,
						},
						blobs: ["info"],
					});
				} catch (e) {
					console.error("hardcore participation mail error", e);
				}
			})();
		}
	}
}

function add_achievement(player, name) {
	player.p.achievements[name] = (player.p.achievements[name] || 0) + 1;
	player.socket.emit("achievement_success", { name: name });
}

function item_achievement_increment(player, item, ach, amount) {
	if (!G.achievements[ach] || !item) {
		return;
	}
	if (item.ach != ach || !item.acc) {
		item.acc = 0;
	}
	var needed = G.achievements[ach].count;
	var old = item.acc;
	var rr = G.achievements[ach].rr || 1;
	item.ach = ach;
	item.acc += amount || 1;
	if (item.acc < needed) {
		if (parseInt(old / rr) != parseInt(item.acc / rr)) {
			player.socket.emit("achievement_progress", { name: ach, count: item.acc, needed: needed });
		}
	} else {
		add_item_property(item, G.achievements[ach].title);
		delete item.ach;
		delete item.acc;
		add_achievement(player, ach);
		cache_player_items(player);
		resend(player, "u+cid+reopen");
	}
}

function achievement_logic_monster_damage(player, monster, damage) {
	try {
		if (monster.type == "grinch") {
			item_achievement_increment(player, player.slots.cape, "festive", damage);
		}
	} catch (e) {
		console.log("#A: " + e);
	}
}

function achievement_logic_monster_kill(player, monster) {
	try {
		if (gameplay == "hardcore") {
			var announce = false;
			["ent", "stompy", "franky", "fvampire", "mvampire", "skeletor", "goo"].forEach(function (m) {
				if (monster.type == m && !E.rewards["first_" + m] && E.minutes) {
					E.rewards["first_" + m] = player.name;
					announce = true;
				}
			});
			if (announce) {
				broadcast("hardcore_info", { E: E, achiever: player.name });
			}
		} else {
		}
	} catch (e) {
		console.log("#A: " + e);
	}
}

function achievement_logic_level(player) {
	try {
		if (gameplay == "hardcore") {
			var announce = false;
			["warrior", "paladin", "priest", "mage", "ranger", "rogue", "wabbit"].forEach(function (c) {
				if (player.type == c && player.level >= 70 && !E.rewards["first_" + c + "_70"] && E.minutes) {
					E.rewards["first_" + c + "_70"] = player.name;
					announce = true;
				}
			});
			if (announce) {
				broadcast("hardcore_info", { E: E, achiever: player.name });
			}
		} else {
		}
	} catch (e) {
		console.log("#A: " + e);
	}
}

function achievement_logic_compound_success(player, item) {
	try {
		if (gameplay == "hardcore") {
			var announce = false;
			if (item.level == 5 && !E.rewards.accessory5 && E.minutes) {
				E.rewards.accessory5 = player.name;
				announce = true;
			}
			if (item.level == 6 && !E.rewards.accessory6 && E.minutes) {
				E.rewards.accessory6 = player.name;
				announce = true;
			}
			if (announce) {
				broadcast("hardcore_info", { E: E, achiever: player.name });
			}
		} else {
		}
	} catch (e) {
		console.log("#A: " + e);
	}
}

function achievement_logic_upgrade_success(player, item) {
	try {
		if (gameplay == "hardcore") {
			var announce = false;
			if (item.level == 8 && !E.rewards.item8 && E.minutes) {
				E.rewards.item8 = player.name;
				announce = true;
			}
			if (item.level == 9 && !E.rewards.item9 && E.minutes) {
				E.rewards.item9 = player.name;
				announce = true;
			}
			if (item.level == 10 && !E.rewards.item10 && E.minutes) {
				E.rewards.item10 = player.name;
				announce = true;
			}
			if (item.level == 11 && !E.rewards.item11 && E.minutes) {
				E.rewards.item11 = player.name;
				announce = true;
			}
			if (item.level == 12 && !E.rewards.item12 && E.minutes) {
				E.rewards.item12 = player.name;
				announce = true;
			}
			if (announce) {
				broadcast("hardcore_info", { E: E, achiever: player.name });
			}
		} else {
		}
	} catch (e) {
		console.log("#A: " + e);
	}
}

function achievement_logic_monster_last_hit(player, monster) {
	try {
		if (server.shutdown) {
			return;
		}
		if (player.slots.mainhand) {
			delete player.slots.mainhand.ach;
		}
	} catch (e) {
		console.log("#A: " + e);
	}
}

function achievement_logic_monster_hit(monster, player, attack) {
	try {
		if (monster.type == "stompy" && !monster.target) {
			item_achievement_increment(player, player.slots.helmet, "stomped");
		} else if (monster.type != "stompy" && player.slots.helmet) {
			delete player.slots.helmet.ach;
		}

		if (monster.type == "goo" || monster.type == "cgoo") {
			item_achievement_increment(player, player.slots.pants, "gooped", attack);
		}
	} catch (e) {
		console.log("#A: " + e);
	}
}

function achievement_logic_burn_last_hit(player) {
	try {
		if (server.shutdown) {
			return;
		}
		item_achievement_increment(player, player.slots.mainhand, "firehazard");
	} catch (e) {
		console.log("#A: " + e);
	}
}
