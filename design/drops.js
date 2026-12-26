// When loaded via eval(), items is already in scope; when loaded standalone, require it
if (typeof items === "undefined") {
	try {
		items = require("./items.js").items;
	} catch (e) {
		try {
			items = require("./design/items.js").items;
		} catch (e2) {}
	}
}

var drops = {
	marketparcel: (typeof npcs !== "undefined" ? npcs : require("./npcs.js").npcs).citizen22.market.exchange,
	gold: {
		base: 0.64, //originally 0.75
		random: 0.8, //originally 1
		x10: 1.0 / 32, //originally 1/12 - later 1/15 - later 1/20 - now 1/32 [03/02/17]
		x50: 1.0 / 480, //originally 1/200 - later 1/300 - later 1/400 - now 1/480 [03/02/17]
	},
	maps: {
		global_static: [],
		global: [
			//[0.000015,"goldenegg"], //originally 0.000005
			//[0.0000001,"5bucks"],
			//[0.0002,"gift0"],
			//[0.004,"gift1"],
			//[0.0004,"redenvelope"],
			//[0.0001,"redenvelopev2"],
			//[0.0001,"redenvelopev3"],
			//[0.00005,"greenenvelope"],
			//[0.0001,"redenvelopev4"],
			//[0.001,"candypop"],
		],
		main: [
			[0.0007, "ringsj"],
			[0.0006, "hpamulet"],
			[0.0006, "hpbelt"],
			[0.00007, "gem0"],
			[0.0001, "wcap"],
			[0.0001, "wshoes"],
			//[0.00005,"goldenegg"],
			//[0.009,"open","eastereggs"],
			//[0.0012,"ornament"],
			//[0.001,"mistletoe"],
			//[0.001,"candycane"],
		],
		winter_cave: [
			[0.0005, "open", "statring"],
			[0.000001, "angelwings"],
			//[0.002,"ornament"],
			//[0.001,"mistletoe"],
			//[0.001,"candycane"],
		],
		winterland: [
			[0.0001, "wattire"],
			[0.0005, "open", "statring"], //previously 0.0003
			//[0.00005,"goldenegg"],
			//[0.009,"open","eastereggs"],
			//[0.002,"ornament"],
			//[0.001,"mistletoe"],
			//[0.001,"candycane"],
		],
		halloween: [
			[0.0001, "wgloves"],
			[0.0001, "wbreeches"],
			[0.0007, "open", "statamulet"],
			//[0.00005,"goldenegg"],
			//[0.009,"open","eastereggs"],
			//[0.0004,"intamulet"],
			//[0.0004,"stramulet"],
			//[0.0001,"candy0"], //originally 0.0002
			//[0.002,"candy1"], //originally 0.004
			//[0.001,"ornament"],
			//[0.001,"mistletoe"],
			//[0.001,"candycane"],
			//[0.0001,"candy0v2"], //originally 0.0002
			//[0.002,"candy1v2"], //originally 0.004
		],
		spookytown: [
			[0.0001, "wbreeches"],
			//[0.0002,"candy0v2"], //originally 0.0002
			//[0.003,"candy1v2"],
			[0.0007, "open", "statbelt"],
		],
		cave: [
			[0.0001, "wattire"],
			[0.0001, "wgloves"],
			[0.0004, "ringsj"],
			[0.0006, "hpamulet"],
			[0.0006, "hpbelt"],
			[0.00008, "gem0"],
			[1.0 / 600000, "cryptkey"],
			//[0.001,"ornament"],
			//[0.001,"mistletoe"],
			//[0.001,"candycane"],
		],
		maintest: [
			[0.001, "ringsj"],
			[0.0007, "hpamulet"],
			[0.0007, "hpbelt"],
		],
		arena: [[0.00008, "gem0"]],
		mansion: [
			[0.0001, "wbreeches"],
			[12.0 / 100000, "lostearring"],
		],
	},
	monsters: {
		hen: [
			[1.0, "whiteegg"],
			[0.1, "whiteegg"],
		],
		rooster: [[1.0 / 10000, "brownegg"]],
		goo: [
			//[0.1/10,"shells",50],
			[0.1 / 40000000, "shells", 50], //originally 0.1/800000 - Shells are rarely a drop [24/11/26]
			[1.0 / 5000, "slimestaff"],
			[1.0 / 1000, "gslime"], //1 .0/1000
			//[1.0/10,"cxjar",1,"wings102"],
			//[1.0,"cxjar",1,"hat100"],
		], //,[0.5,"open","lightmage"]
		crab: [
			[2.0 / 10000000, "suckerpunch"],
			[5.0 / 1000, "seashell"],
			[1.0 / 1000, "crabclaw"],
			[4.0 / 1000, "reefglass"],
			[1.0 / 20000, "cclaw"],
		],
		bee: [
			[1.0 / 100, "beewings"],
			[1.0 / 6000, "stinger"],
		],
		porcupine: [
			[1.0 / 1000, "pleather"],
			[1.0 / 5000, "hbow"],
		],
		stoneworm: [
			[1.0 / 12000, "swifty"],
			[1.0 / 300, "dstones"],
		],
		minimush: [
			[1.0 / 60, "spores"],
			[1.0 / 5000, "mushroomstaff"],
			[1.0 / 9000000, "cxjar", 1, "hat407"],
			[1.0 / 60000000, "cxjar", 1, "hat406"],
		],
		frog: [
			[16.0 / 100, "seashell"],
			[1 / 5000000.0, "5bucks"], //originally 1/100000 - Shells are rarely a drop [24/11/26]
			[1 / 400.0, "lotusf"],
		],
		squigtoad: [
			[5.0 / 100, "seashell"],
			[1.0 / 400, "frogt"],
		],
		osnake: [
			[1.0 / 10000, "snakeoil"],
			[1.0 / 2000, "snakefang"],
		],
		snake: [[1.0 / 100000, "snakeoil"]],
		rat: [[1.0 / 500, "rattail"]],
		armadillo: [
			[1.0 / 20000, "sshield"],
			[8.0 / 10000, "ascale"],
		],
		squig: [
			[12.0 / 1000, "seashell"],
			[1.0 / 20000, "ink"],
		],
		cgoo: [
			[8.0 / 1000, "gem1"],
			[0.00008, "shadowstone"],
			[1.0 / 20000, "ijx"],
		],
		poisio: [
			[3.2 / 1000, "poison"],
			[1.0 / 3000, "smush"],
		],
		snowman: [
			[0.01, "iceskates"],
			[0.05, "xmace"],
			[0.3, "candycane"],
			[0.2, "candycane"],
			[0.1, "candycane"],
			[0.1, "candycane"],
			[0.1, "candycane"],
			[0.1, "mistletoe"],
			[1.0 / 1225, "offering"],
			[1, "carrot"],
			[1, "snowball"],
			[1, "snowball"],
			[0.0025, "wbookhs"],
		],
		tiger: [
			//every hit
			[0.1, "tigerhelmet"],
			[0.001, "tigercape"],
			[0.001, "tigerstone"],
			[0.01, "tigershield"],
		],
		arcticbee: [
			[0.00005, "essenceoffrost"],
			[1.0 / 1000, "bfur"],
			[1.0 / 2500, "frostcore"],
		],
		mole: [
			[0.012, "gemfragment"],
			[2.0 / 100000, "molesteeth"],
		],
		oneeye: [
			[1.0 / 500000, "amuletofm"],
			[1.0 / 3000000, "mpxbelt"],
			[1.0 / 250000, "stonegaze"],
		],
		crabx: [
			[4.0 / 10000000, "suckerpunch"],
			[2.0 / 100, "seashell"],
			[4.0 / 100, "reefglass"],
			[1.0 / 500, "cclaw"],
			[1.0 / 10000, "cshell"],
		],
		crabxx: [
			[4.0 / 10000, "suckerpunch"],
			[100, "seashell"],
			[100, "seashell"],
			[500, "cclaw"],
			[10000, "cshell"],
			[1000, "funtoken"],
			[250, "funtoken"],
			[250, "funtoken"],
			[10, "funtoken"],
			[10, "funtoken"],
		],
		rgoo: [
			[20, "funtoken"],
			[0.025, "open", "lglitch"],
		],
		bgoo: [[0.25, "funtoken"]],
		croc: [[9.0 / 10000, "cscale"]],
		prat: [
			[(10.0 * 8) / 10000000, "platinumnugget"],
			[5.0 / 1000, "rfangs"],
		],
		boar: [
			[0.01, "leather"],
			[1.0 / 200000, "btusk"],
		],
		tortoise: [
			[2.0 / 10000, "shield"],
			[1.0 / 1000, "seashell"],
			[1.0 / 100, "reefglass"],
		],
		wolf: [
			[1.0 / 40, "leather"],
			[1.0 / 560000, "frostfang"],
		],
		wolfie: [[1.0 / 50, "leather"]],
		stompy: [
			[1, "leather"],
			[1, "leather"],
			[1, "leather"],
			[1, "leather"],
			[1.0 / 500, "snring"],
		], //[0.3,"mistletoe"],[0.4,"candycane"],[1,"ornament"],[1,"ornament"],
		dknight2: [
			[0.01, "shield"], //0.025 before [03/12/16]
			[0.0008, "fireblade"], //0.0016 before
		],
		mvampire: [
			[0.1, "intearring"],
			[0.1, "strearring"],
			[0.1, "dexearring"],
			[0.05, "firestaff"],
			[0.03, "mcape"],
			[0.01, "forscroll"],
			[1.0 / 400000, "cxjar", 1, "coolblueg"],
			[1.0 / 80000, "sanguine"],
			[1.0 / 10, "voidthread"],
		],
		fvampire: [
			[0.3, "open", "statamulet"],
			[0.04, "firestaff"],
			[0.01, "mcape"],
			[0.01, "armorbox"],
			[0.01, "forscroll"],
			[1.0 / 200000, "cxjar", 1, "catbatg"],
			[1.0 / 40, "offeringp"],
			[1.0 / 50000, "sanguine"],
			[1.0 / 10, "voidthread"],
		],
		//"phoenix":[[0.08,"intearring"],[0.08,"strearring"],[0.08,"dexearring"],[0.02,"firestaff"],[0.02,"fireblade"]],
		phoenix: [
			[0.7, "vitscroll"],
			[0.12, "intearring"],
			[0.12, "strearring"],
			[0.12, "dexearring"],
			[0.12, "vitearring"],
			[0.04, "firestaff"],
			[0.04, "firebow"],
			[0.04, "fireblade"],
			[1, "stormfeather", 3],
			[1.0 / 50, "embercore"],
			[1.0 / 40000, "fcape"],
			[1.0 / 600, "offeringp"],
			[1.0 / 64000000, "cxjar", 1, "hairdo606"],
		], // Added firebow [2024/04/12]
		mechagnome: [
			[0.2, "electronics"],
			[0.2, "electronics"],
			[0.2, "electronics"],
			[0.00001, "networkcard"],
			[1.0 / 10000000, "mpxamulet"],
			[1.0 / 42000, "gnomecap"],
		],
		bat: [
			[4.0 / 1000, "wbook0"],
			[5.0 / 1000, "bwing"],
			[1.0 / 40000, "voidthread"],
			[1.0 / 100000000, "cxjar", 1, "wings102"],
		],
		scorpion: [
			[6.0 / 10000, "quiver"],
			[1.0 / 4000, "sstinger"],
		],
		pinkgoblin: [
			[1.0 / 24000, "bkey"],
			[1.0 / 10, "horsecape"],
		],
		spider: [
			[0.001, "spidersilk"],
			[1.0 / 5000, "offeringp"],
			[1.0 / 10000, "spiderkey"],
		],
		tinyp: [[1.0 / 1, "offeringp"]],
		gscorpion: [[0.002, "quiver"]],
		xscorpion: [
			[0.0024, "quiver"],
			[0.00024, "vitscroll"],
			[2.0 / 1000000, "glitch"],
			[8.0 / 100000, "svenom"],
			[1.0 / 280000, "scorpionseal"],
		],
		bscorpion: [
			[1.0 / 20, "offeringp"],
			[1.0 / 70000, "canopener"],
		],
		//"ghost":[[0.001,"candy0"]],
		ghost: [
			[0.0002, "pmace"], //0.001 was tooooo high
			[1.0 / 20, "drapes"],
			[1.0 / 320000, "graveglass"],
		],
		booboo: [
			[0.005, "essenceofether"],
			[5.0 / 100000, "ectoplasm"],
		],
		mummy: [
			[1.0 / 4000, "open", "weaponofthedead"],
			[1.0 / 500, "bandages"],
			[1.0 / 20, "drapes"],
			[1.0 / 290000, "mummyhex"],
		],
		nerfedmummy: [[1.0 / 100, "drapes"]],
		rimedjinn: [[0.6, "rimeglass"], [0.08, "essenceoffrost"], [0.0002, "frozenkey"], [0.005, "djinncrown"], [0.0033333333333333335, "covemantle"], [0.0016666666666666668, "stillwaterlens"]],
		iceroamer: [
			[0.0001, "essenceoffrost"],
			[0.00001, "frozenkey"],
		],
		icegolem: [
			[5, "frozenkey"],
			[10, "essenceoffrost"],
			[1, "frostcore", 5],
			[0.06, "icecrown"], // Holiday Season 2026
		],
		fireroamer: [
			[1.0 / 1442, "orbofstr"],
			[1.0 / 1442, "orbofdex"],
			[1.0 / 64, "essenceoffire"],
		],
		pppompom: [
			[1.0 / 1000, "orbofint"],
			[1.0 / 1000, "orbofvit"],
			[1.0 / 420000, "blightcap"],
		],
		mrpumpkin: [
			[100, "candy0", 5],
			[100, "candy1", 10],
			[100, "candy1"],
			[10, "phelmet"],
			[10.0 / 100000, "cxjar", 1, "gcandle"],
			[10.0 / 100000, "cxjar", 1, "breyes"],
		],
		mrgreen: [
			[100, "candy0", 5],
			[100, "candy1", 10],
			[100, "candy1"],
			[10, "gphelmet"],
			[15.0 / 100000, "cxjar", 1, "bathat"],
			[1.0 / 100, "hdagger"],
		],
		jr: [
			//[1,"swirlipop"],
			[0.1, "candy0"],
			[0.1, "candy1"], //[1,"candy1v2"],[1,"candy1v2"],[1,"candy1v2"],[1,"candy1v2"],
			[1, "pstem"],
			[1.0 / 1000, "hdagger"],
			[1, "ololipop"],
		],
		greenjr: [
			//[1,"greenbomb"],
			[0.1, "candy0"],
			[0.1, "candy1"], //[1,"candy1v2"],[1,"candy1v2"],[1,"candy1v2"],[1,"candy1v2"],
			[1.0 / 1000, "bcandle"],
			[1.0 / 1000, "hdagger"],
			[1, "ashleaf", 10],
			[1, "glolipop"],
		],
		slenderman: [
			[1.0 / 200, "cxjar", 1, "mmakeup13"],
			[1.0 / 20, "sbelt"],
			[100, "candy0"],
			[100, "candy1"],
		],
		// Halloween events. Cooperative rows are per share of the fight, like Mr. Pumpkin's: with one extra table
		// pass per 10 fighters, a row of weight w hands a crowd about w x Luck copies a fight, capped at one a fighter.
		horseman: [
			[100, "candy0", 5],
			[100, "candy1", 10],
			// Weight 10: each fighter averages five Parcels a night at any crowd size
			[10, "witchparcel", 5],
			[4, "pstem", 25],
			// About one Horseman's Pumpkin a night for a usual crowd, one Burning Candle every other night
			[0.5, "horsemanpumpkin"],
			[0.25, "bcandle"],
		],
		jackowalker: [
			[1, "pstem"],
			[0.05, "candy1"],
		],
		zombie: [
			[0.02, "bandages"],
			[0.01, "mbones"],
		],
		ghoul: [
			[0.06, "bandages"],
			[0.0015, "ectoplasm"],
		],
		// Twelve rounds a day: the scarce materials come about once a realm-day
		gargoyle: [
			[100, "candy1", 6],
			// Weight 10, like Mr. Pumpkin's helmet: with the extra table roll per 10 fighters, each fighter averages a Parcel at any crowd size
			[10, "witchparcel"],
			[1, "essenceofether", 2],
			[0.05, "ectoplasm"],
			[0.04, "bcandle"],
		],
		bbpompom: [
			[0.0004, "essenceoffrost"],
			[6.0 / 1000, "lspores"],
			[1.0 / 1000000, "cxjar", 1, "hat407"],
			[1.0 / 20000000, "cxjar", 1, "hat406"],
		],
		skeletor: [
			[0.5, "gem1"],
			[0.1, "gem1"],
			[0.1, "gem1"],
			[0.1, "gem1"],
			[0.02, "weaponbox"],
			[0.05, "armorbox"],
			[0.01, "shadowstone"],
			[1.0 / 50, "dawnwardaegis"],
			[1.0 / 5000, "scythe"],
		],
		greenfairy: [[1, "stick"]],
		redfairy: [[1, "stick"]],
		bluefairy: [[1, "stick"]],
		// The healed Reindeer: Santa's thanks, shared by how much each helper healed
		rudolph: [
			[3, "candycane", 2],
			[2, "hotchocolate"],
			[0.5, "rednose"],
			[0.01, "iceskates"],
			[0.03, "jinglebell"], // Holiday Season 2026
		],
		pinkgoo: [
			[0.3, "cupid"],
			[0.001, "emptyheart"],
			[0.0005, "solitaire"],
		],
		target_ar500red: [
			[1, "shadowstone"],
			[0.5, "shadowstone"],
			[0.25, "shadowstone"],
			[0.125, "shadowstone"],
			[0.0625, "shadowstone"],
		],
		franky: [
			[30, "cryptkey"],
			[30, "tombkey"],
			[20, "candy0"],
			[20, "candy0"],
			[20, "candy0"],
			[20, "candy0"],
			[200, "candy1"],
			[200, "candy1"],
			[200, "candy1"],
			[200, "candy1"],
			[10, "frankypants"],
			[1.0 / 8000, "cxjar", 1, "marmor3h"],
		],
		dragold: [
			[3, "goldenegg"],
			[3, "goldenegg"],
			[20, "essenceoffire"],
			[10, "essenceoffire"],
			[10, "essenceoffire"],
			[0.005, "embercore"],
			[0.2, "offering"],
			[0.2, "lmace"],
			[2.0 / 4 / 1000 / 1000, "cxjar", 1, "hat400"],
			[2.0 / 6 / 1000 / 1000, "chrysalis0"],
			[1, "horsecapeg"],
		],
		ent: [
			[1, "essenceofnature"],
			[1, "ashleaf", 20],
			[1, "verdantcore", 2],
			[1 / 10000.0, "sapstone"],
			[0.02, "woodensword"],
			[1 / 100000.0, "stick"],
			[1 / 200000.0, "nheart"],
		],
		plantoid: [
			[0.004, "essenceofnature"],
			[0.02, "ashleaf"],
			[1.0 / 3000, "verdantcore"],
			[7.0 / 10000000, "ringofluck"],
		],
		grinch: [
			[1 / 250, "ringhs"],
			[10, "wbookhs"],
			[20.0, "gcape"],
			[1.0 / 10000, "northstar"],
			[1.0 / 10000, "dkey"],
			[10, "iceskates"],
			[1, "sweaterhs"],
			[0.03, "starlightmace"], // Holiday Season 2026: the star he took from the New Year Tree
		],
		bigbird: [
			[0.05, "feather0"],
			[0.01, "stormfeather"],
		],
		harpy: [
			[0.01, "feather1"],
			[0.01, "feather1"],
			[0.01, "feather1"],
			[0.01, "feather1"],
			[0.01 / 600.0, "harpybow"],
			[0.1, "essenceoffrost"],
			[1.0 / 2000, "harbringer"],
			[1.0 / 220000, "harpyecho"],
		],
		rharpy: [
			[0.05, "feather1"],
			[0.05, "feather1"],
			[0.05, "feather1"],
			[0.05, "feather1"],
			[0.05 / 100.0, "harpybow"],
			[1, "essenceoffrost"],
			[1, "essenceoffrost"],
		],
		wabbit: [
			[10, "open", "eastereggs"],
			[10, "open", "eastereggs"],
			[10, "open", "eastereggs"],
			[10, "open", "eastereggs"],
			[10, "open", "eastereggs"],
			[10, "open", "eastereggs"],

			[1, "open", "eastereggs"],
			[0.9, "open", "eastereggs"],
			[0.8, "open", "eastereggs"],
			[0.2, "open", "eastereggs"],
			[0.2, "open", "eastereggs"],
			[0.2, "open", "eastereggs"],
			[0.01, "goldenegg"], //originally 0.02 [11/04/19]
			[0.01, "open", "basketofeggs"],
			[0.001, "cxjar", 1, "drop_egg"],
		],
		goldenbat: [
			[0.8, "handofmidas"],
			[1, "bataxe"],
			[0.01, "bfang"],
		],
		a1: [
			[1.0 / 20000, "vring"],
			[1.0 / 2000, "vorb"],
			[1.0 / 1000, "vcape"],
			[1.0 / 10, "vattire"],
			[0.001, "vblood"],
		],
		a2: [
			[1.0 / 20000, "vring"],
			[1.0 / 2000, "cxjar", 1, "hairdo607"],
			[1.0 / 200, "vdagger"],
			[1.0 / 200, "vdagger"],
			[0.001, "vblood"],
		],
		a3: [
			[1.0 / 10, "vgloves"],
			[1.0 / 200, "vhammer"],
			[1.0 / 200, "vhammer"],
			[0.001, "vblood"],
		],
		a4: [
			[1.0 / 1000, "vorb"],
			[1.0 / 200, "cyber"],
			[1.0 / 20000, "cxjar", 1, "mask104"],
			[0.001, "vblood"],
		],
		a5: [
			[1.0 / 10, "vboots"],
			[1.0 / 2000, "cxjar", 1, "hairdo608"],
			[0.001, "vblood"],
			[1.0 / 10000, "sbelt"],
		],
		a6: [
			[1.0 / 10, "mbelt"],
			[1.0 / 200, "cyber"],
			[1.0 / 20000, "cxjar", 1, "mask105"],
			[0.001, "vblood"],
		],
		a7: [
			[1.0, "fieldgen0"],
			[1.0, "oozingterror"],
			[0.001, "vblood"],
		],
		a8: [
			[1.0 / 10, "vgloves"],
			[1.0 / 100, "vstaff"],
			[0.001, "vblood"],
			[1.0 / 4000, "sbelt"],
		],
		vbat: [
			[1.0 / 2, "cearring"],
			[1.0 / 2, "cring"],
		],
		xmagex: [
			[1.0 / 50, "zapper"],
			[1.0 / 5000, "trigger"],
			[1.0 / 500, "mpxamulet"],
			[1.0 / 500, "mpxgloves"],
			[1.0 / 200000, "warpvest"],
			[1.0 / 500, "starkillers"],
			[1.0 / 100, "sbelt"],
		],
		sparkbot: [
			[1.0 / 8000, "sparkstaff"],
			[1.0 / 200000, "platinumingot"],
			[1.0 / 25000, "platinumnugget"],
			[1.0 / 9500, "goldingot"],
			[1.0 / 1200, "goldnugget"],
			[1.0 / 6000, "bronzeingot"],
			[1.0 / 700, "bronzenugget"],
			[1.0 / 420000, "groundingstrap"],
		],
		targetron: [
			[1.0 / 4000, "alloyquiver"],
			[1.0 / 200000, "platinumingot"],
			[1.0 / 25000, "platinumnugget"],
			[1.0 / 9500, "goldingot"],
			[1.0 / 1200, "goldnugget"],
			[1.0 / 6000, "bronzeingot"],
			[1.0 / 700, "bronzenugget"],
		],
		goldenbot: [
			[1.0 / 1, "handofmidas"],
			[1.0 / 2, "goldenegg"],
			[1.0 / 50, "goldring"],
			[1.0 / 75, "goldbooster"],
			[1.0 / 150, "ukey"],
			[1.0 / 1000000, "goldenpowerglove"],
		],
		kobold: [
			[1.0 / 84000, "koboldbelt"],
			[0.05, "gemfragment"],
			[1.0 / 350, "bronzenugget"],
			[1.0 / 600, "goldnugget"],
			[1.0 / 12500, "platinumnugget"],
		],
		mimic: [
			[1.0 / 19, "mimicgrin"],
			[1, "goldnugget"],
			[0.25, "platinumnugget"],
			[1, "gemfragment", 5],
			[0.5, "open", "armorbox"],
			[0.5, "open", "weaponbox"],
		],
		paledino: [
			[1.0 / 30, "paleclaw"],
			[1, "mbones", 5],
			[0.5, "essenceofnature", 3],
			[0.05, "sshield"],
		],
		manyeye: [
			[1.0 / 17, "watchersearring"],
			[1, "gemfragment", 3],
			[0.25, "platinumnugget"],
		],
		dryad: [
			[1.0 / 5000, "pclaw"],
			[1.0 / 500, "essenceofnature"],
			[1.0 / 550, "gem0"],
			[1.0 / 25000, "elixirpnres"],
			[1.0 / 390000, "heartwoodlocket"],
		],
		odino: [
			[1.0 / 400, "mbones"],
			[1.0 / 6000, "sshield"],
			[1.0 / 10000, "tombkey"],
		],
		ggreenpro: [
			[1.0 / 1.0, "orbofplague"],
			[1.0 / 25, "spikedhelmet"],
			[1.0 / 20000, "tombkey"],
		],
		gredpro: [
			[1.0 / 1.0, "orboffire"],
			[1.0 / 25, "spikedhelmet"],
			[1.0 / 20000, "tombkey"],
		],
		gbluepro: [
			[1.0 / 1.0, "orboffrost"],
			[1.0 / 25, "spikedhelmet"],
			[1.0 / 20000, "tombkey"],
		],
		gpurplepro: [
			[1.0 / 1.0, "orbofresolve"],
			[1.0 / 25, "spikedhelmet"],
			[1.0 / 20000, "tombkey"],
		],
		spiderr: [
			[1.0 / 1.0, "cocoon"],
			[1.0 / 1.0, "spidersilk"],
			[1.0 / 1.0, "spidersilk"],
			[1.0 / 1.0, "poison"],
			[1.0 / 3.0, "troll"],
		],
		spiderbl: [
			[1.0 / 1.0, "cocoon"],
			[1.0 / 1.0, "spidersilk"],
			[1.0 / 1.0, "spidersilk"],
			[1.0 / 1.0, "poison"],
			[1.0 / 3.0, "troll"],
		],
		spiderbr: [
			[1.0 / 1.0, "cocoon"],
			[1.0 / 1.0, "spidersilk"],
			[1.0 / 1.0, "spidersilk"],
			[1.0 / 1.0, "poison"],
			[1.0 / 3.0, "troll"],
		],
	},
	monsters_home_server: {
		crabxx: [
			[1.0, "reefglass", 3],
			[1.0 / 1000, "suckerpunch"],
			[1000, "funtoken"],
			[1000, "funtoken"],
			[1000, "funtoken"],
		],
		rharpy: [
			[0.05, "feather1"],
			[0.2, "essenceoffrost"],
		],
		phoenix: [
			[0.5, "stormfeather"],
			[0.005, "embercore"],
		],
		icegolem: [
			[1.0, "essenceoffrost", 2],
			[0.05, "frostcore"],
		],
		dragold: [
			[3, "goldenegg"],
			[50, "essenceoffire"],
			[40, "essenceoffire"],
			[30, "essenceoffire"],
			[1.0, "essenceoffire"],
			[1, "embercore", 2],
			[0.75, "lmace"],
			[0.5, "lmace"],
		],
		franky: [
			[1.0 / 2000, "mpxgloves"],
			[1.0 / 5000, "ukey"],
			[1.0, "bandages", 10],
			[0.005, "ectoplasm"],
		],
		mrgreen: [
			[0.01, "fallen"],
			[1.0, "candy0", 7],
			[1.0, "candy1", 14],
			[0.342857, "candy0", 6],
			[0.342857, "candy1", 12],
			//[0.045714,"candy0", 15]
			//[0.085714, "candy1", 55] "jackpot" chance?
		],
		mrpumpkin: [
			[0.01, "fallen"],
			[1.0, "candy0", 6],
			[1.0, "candy1", 12],
			[0.285714, "candy0", 4],
			[0.285714, "candy1", 8],
			//[0.045714,"candy", 15]
			//[0.045714,"candy1", 45] "jackpot" chance?
		],
		snowman: [
			[0.1, "candycane"],
			[0.1, "candycane"],
			[0.1, "mistletoe"],
			[1.0 / 1225, "offering"],
			[0.01, "wbookhs"],
		],
		grinch: [
			[1 / 100, "ringhs"],
			[10, "wbookhs"],
			[5, "wbookhs"],
			[3, "wbookhs"],
			[20.0, "gcape"],
			[1, "sweaterhs"],
		],
	},
	konami: [
		[6.0 / 10000000, "powerglove"],
		[2.0 / 1000000000, "goldenpowerglove"],
	],
	statamulet: [
		[1, "intamulet"],
		[1, "stramulet"],
		[1, "dexamulet"],
	],
	statbelt: [
		[1, "intbelt"],
		[1, "strbelt"],
		[1, "dexbelt"],
	],
	statring: [
		[1, "intring"],
		[1, "vitring"],
		[1, "dexring"],
		[1, "strring"],
	],
	basicelixir: [
		[1, "elixirvit0"],
		[0.1, "elixirvit1"],
		[0.01, "elixirvit2"],
		[1, "elixirstr0"],
		[0.1, "elixirstr1"],
		[0.01, "elixirstr2"],
		[1, "elixirdex0"],
		[0.1, "elixirdex1"],
		[0.01, "elixirdex2"],
		[1, "elixirint0"],
		[0.1, "elixirint1"],
		[0.01, "elixirint2"],
	],
	//quests
	glitch: [], //populated below
	lglitch: [],
	gemfragment: [
		[0.5, "gem0"],
		[0.00001, "fury"],
		[1, "t2stramulet"],
		[1, "t2intamulet"],
		[1, "t2dexamulet"],
	],
	seashell: [
		[0.000001, "vitscroll", 10],
		[1, "open", "basicelixir"],
		[0.00002, "fury"],
	],
	leather: [
		[20, "cape"],
		[1, "bcape"],
		[0.5, "open", "armorbox"],
	],
	lostearring0: [
		//0
		[1, "open", "armorbox"],
	],
	lostearring1: [
		//300k - 3X
		[1, "open", "weaponbox"],
	],
	lostearring2: [
		//9.2m - 9X
		[1, "wbook1"],
		[0.25, "t2quiver"],
	],
	lostearring3: [
		//36m - 27X
		[0.5, "fury"],
		[5, "handofmidas"],
	],
	lostearring4: [
		//~120m - 81X
		[1, "hhelmet"], //tier3
		[0.8, "harmor"],
		[1, "hpants"],
		[1.1, "hgloves"],
		[0.5, "hboots"],
		[0.1, "xhelmet"], //tier4
		[0.08, "xarmor"],
		[0.1, "xpants"],
		[0.11, "xgloves"],
		[0.05, "xboots"],
	],
	//events
	mistletoe: [
		[0.12, "eggnog"],
		[1, "hotchocolate"],
		[1, "warmscarf"],
		[1, "snowball", 10],
		[0.1, "santasbelt"],
		[1, "candycanesword"],
		[1, "ornamentstaff"],
		[0.8, "merry"],
		[0.05, "mshield"],
		[1, "rednose"],
		[1, "xmashat"],
		[1, "xmasshoes"],
		[0.8, "xmassweater"],
		[1, "xmaspants"],
		[0.8, "mittens"],
		[0.02, "angelwings"],
		//[0.1,"orbofsc"],
		[0.008, "supermittens"],
		[0.0001, "mearring"],
		[3.6, "open", "gem0"],
	],
	candycane: [
		[0.05, "open", "xN"],
		[0.1, "eggnog"],
		[1, "hotchocolate"],
		[1, "warmscarf"],
		[1, "snowball", 10],
		[0.1, "snowflakes"],
		[0.1, "santasbelt"],
		[1, "candycanesword"],
		[1, "ornamentstaff"],
		[0.8, "merry"],
		[0.05, "mshield"],
		[1, "rednose"],
		[1, "xmashat"],
		[1, "xmasshoes"],
		[1, "xmassweater"],
		[1, "xmaspants"],
		[1, "mittens"],
		[0.02, "angelwings"],
		//[0.1,"orbofsc"],
		[0.008, "supermittens"],
		[3.6, "open", "gem0"],
		[0.00001, "northstar"],
	],
	"5bucks": [
		[0.02, "5bucks", 2],
		[1, "shells", 800],
	],
	ornament: [
		[0.1, "eggnog"],
		[1, "hotchocolate"],
		[1, "warmscarf"],
		[1, "snowball", 10],
		[0.1, "santasbelt"],
		[1, "candycanesword"],
		[1, "ornamentstaff"],
		[0.05, "mshield"],
		[0.8, "merry"],
		[1, "rednose"],
		[1, "xmashat"],
		[1, "xmasshoes"],
		[0.8, "xmassweater"],
		[1, "xmaspants"],
		[0.8, "mittens"],
		[0.02, "angelwings"],
		//[0.1,"orbofsc"],
		[0.012, "supermittens"],
		[0.001, "orboftemporal"],
		[3.6, "open", "gem0"],
	],
	xbox: [
		[1, "open", "armorx"],
		[1, "harbringer"],
		[1, "t2quiver"],
		[0.1, "orboftemporal"],
		[0.1, "exoarm"],
		[0.06, "fury"],
		[0.12, "starkillers"],
		[0.01, "northstar"],
	],
	redenvelope: [
		[1000, "gold", 500000],
		[1, "gold", 100000000],
		[10, "cdragon"],
		[40, "puppyer"],
	],
	redenvelopev2_shouldhavebeen: [
		[2000, "gold", 50000],
		[1, "gold", 10000000],
		[300, "firecrackers"],
		[0.1, "dragondagger"],
		[1, "cdragon"],
	],
	redenvelopev2: [
		[2000, "gold", 500000],
		[2, "gold", 10000000],
		[3000, "firecrackers"],
		[1, "dragondagger"],
		[1, "cdragon"],
	],
	redenvelopev3: [
		[2000, "gold", 50000],
		[1, "gold", 10000000],
		[300, "firecrackers"],
		[0.1, "dragondagger"],
		[1, "cdragon"],
	],
	redenvelopev4: [
		[2000, "gold", 50000],
		[1, "gold", 10000000],
		[300, "firecrackers"],
		[0.1, "dragondagger"],
		[1, "cdragon"],
	],
	greenenvelope: [
		[2000, "gold", 50000],
		[1, "gold", 10000000],
		[300, "firecrackers"],
		[0.1, "dragondagger", null, null, "lucky"],
		[0.3, "lmace", null, null, "lucky"],
		[1, "oxhelmet", null, null, "lucky"],
		[0.1, "cdragon", null, null, "lucky"],
		[0.1, "snakeoil"], //2025
	],
	brownenvelope: [
		[2000, "gold", 50000],
		[1, "gold", 10000000],
		[300, "firecrackers"],
		[0.1, "dragondagger", null, null, "lucky"],
		[0.3, "lmace", null, null, "lucky"],
		[1, "oxhelmet", null, null, "lucky"],
		[0.1, "cdragon", null, null, "lucky"],
		[0.1, "snakeoil"], //2025
		[0.3, "horsecapeg"],
	],
	eastereggs: [
		[1, "egg0"],
		[1, "egg1"],
		[1, "egg2"],
		[1, "egg3"],
		[1, "egg4"],
		[1, "egg5"],
		[1, "egg6"],
		[1, "egg7"],
		[1, "egg8"],
	],
	xN: [
		[1, "x0"],
		[1, "x1"],
		[1, "x2"],
		[1, "x3"],
		[1, "x4"],
		[1, "x5"],
		[1, "x6"],
		[1, "x7"],
		[1, "x8"],
	],
	goldenegg: [
		[100, "gold", 1000000],
		[10, "gold", 10000000],
		[1, "gold", 100000000],
	],
	basketofeggs: [
		[1, "bunnyelixir"],
		//[1,"bunnyears"],
		//[1,"pyjamas"],
		[1, "eears"],
		[1, "epyjamas"],
		[1, "ecape"],
		[1, "eslippers"],
		[0.5, "carrotsword"],
		[0.1, "bataxe"],
		[0.04, "pinkie"],
		[0.04, "oozingterror"],
		[0.04, "harbringer"],
		[0.001, "rabbitsfoot"], //originally 0.02
	],
	gift0: [
		//[1,"tristone"],
		[1, "ftrinket"],
		[1, "poker"],
		[0.5, "partyhat"],
		[0.008, "mysterybox"],
		[0.1, "cake"],
		[0.5, "open", "armorx"],
		[0.18, "scroll3"],
	],
	gift1: [
		[1, "open", "thrash"],
		[0.4, "cake"],
		[0.2, "poker"],
		[1, "confetti"],
		//[1,"tristone"],
		[0.8, "partyhat"],
		[0.1, "gift0"],
		[0.1, "open", "armorbox"],
		[0.05, "ftrinket"],
		[0.006, "scroll3"],
		[0.006, "mysterybox"],
		[0.002, "offering"],
		[0.0003, "luckbooster"],
	],
	anniversary_equipment: [
		[15, "candleward"],
		[15, "paradequiver"],
		[14, "homecominghelm"],
		[14, "homecomingcoat"],
		[14, "homecomingcape"],
		[10, "guestbook"],
		[10, "reunionbow"],
		[8, "keepsakependant"],
	],
	anniversarygift: [
		[608910, "gold", 5000],
		[200000, "gold", 20000],
		[190000, "open", "anniversary_legacy"],
		[990, "open", "anniversary_equipment"],
		[99, "cxjar", 1, "makeawish"],
		[1, "cxjar", 1, "ikissyou"],
	],
	anniversary_kiss: [
		[1, "cxjar", 1, "ikissyou"],
		[999, "empty"],
	],
	// Independent extra rolls after opening a cake, not weights in its prize pool.
	sixcake_bonus: [
		[1, "anniversarygift", 3],
		[1.0 / 100000, "cxjar", 1, "ikissyou"],
	],
	//thrash
	thrash: [
		[1, "coat"],
		[1, "shoes"],
		[1, "pants"],
		[1, "gloves"],
		[1, "helmet"],
		[1, "empty"],
	],
	//gems
	gem0: [
		[0.5, "weaponbox"],
		[1.5, "armorbox"],
		[0.5, "gold", 100000],
		[1, "gold", 200000],
		[1, "gold", 200000],
		[1, "gold", 400000],
		[0.5, "gold", 800000],
		[0.1, "gold", 1600000],
		[0.1, "gold", 3200000],
		[0.05, "gold", 6400000],
		[0.05, "offering"],
		[1, "scroll1", 10],
		[0.5, "cscroll1", 4],
		[0.0001, "scroll3", 1],
		[0.0001, "cscroll3", 1],
	],
	gem1_old: [
		[0.1, "weaponbox"],
		[0.3, "armorbox"],
		[0.1, "gem0"],
		[3, "gold", 50000],
		[2, "gold", 100000],
		[0.5, "gold", 200000],
		[0.1, "gold", 400000],
		[0.01, "gold", 800000],
		[0.001, "gold", 1600000],
		[0.001, "gold", 3200000],
		[0.001, "offering"],
		[0.5, "scroll0", 75],
		[0.5, "cscroll0", 8],
		[0.2, "scroll1", 2],
		[0.2, "cscroll1", 1],
		[0.001, "shells", 50],
	],
	gem1: [
		[0.1, "weaponbox"],
		[0.3, "armorbox"],
		[0.001, "offering"],
		[1, "open", "thrash"],
		[0.012, "gemfragment"],
	],
	candypop: [
		[1, "weaponbox"],
		[1, "armorbox"],
		[10, "gold", 10000],
		[10, "hpot1", 100],
		[10, "mpot1", 100],
		[10, "scroll0", 5],
		[5, "cscroll0", 2],
		[1, "scroll1", 1],
		[0.5, "cscroll1", 1],
		[0.1, "emptyheart"],
		[1, "cupid"],
	],
	// An opened Witch's Parcel (exchanged at the Witch). Weights add up to 100.
	witchparcel: [
		// Parcels come about six times as often as when the Cipher paid 1 per fitting mix and 5 for a crack
		// (about 34 a day for an active account, agentic payout_model.py), so every valuable row holds about a
		// sixth of its old rate: each valuable item's daily supply from Parcels stays where it was. Potions and
		// plain scrolls fill the rest. Parcels hold no Primordial Essence or Primling.
		[28, "hpot1", 10],
		[28, "mpot1", 10],
		[20, "cscroll0", 4],
		[14, "scroll0", 5],
		[2, "scroll1", 2],
		[2, "cscroll1"],
		[1.4, "cipherdraught"],
		[1.6, "gemfragment", 3],
		[1.4, "goldnugget"],
		[1.2, "funtoken", 4],
		[0.25, "scroll2"],
		[0.025, "cscroll2"],
		[0.01, "platinumnugget"],
		[0.01, "crookedkey"],
		[0.01, "patchbuckler"],
		[0.01, "blackcatbell"],
		[0.01, "nightmarketsash"],
		[0.004, "hexweavegloves"],
		[0.004, "candleboots"],
		[0.004, "witchlightmantle"],
		[0.004, "laughingbook"],
		[0.004, "cxjar", 1, "sinisterlaugh"],
	],
	candy0: [
		[0.008, "spookyamulet"],
		[1, "gold", 480000],
		[0.0005, "cxjar", 1, "hat410"],
		[0.001, "vblood"],
		[0.12, "lantern"],
		[0.1, "talkingskull"],
		[1, "jacko"],
		[0.1, "gphelmet"],
		[1, "throwingstars"],
		[2, "pumpkinspice"],
		[0.1, "candy0", 5],
		[1, "open", "weaponofthedead"],
		[0.008, "mysterybox"],
		[0.001, "gbow"],
		[0.0005, "starkillers"],
		[0.002, "swirlipop"],
		[0.002, "greenbomb"],
		[0.0005, "fury"],
		[0.1, "open", "armorx"],
	],
	candy1: [
		[0.8, "skullamulet"],
		[0.05, "broom"],
		[1, "gold", 80000],
		[0.03, "lantern"],
		[0.8, "phelmet"],
		[4.5, "smoke"],
		[4.5, "pumpkinspice"],
		[0.4, "candy0"],
		[0.002, "swirlipop"],
		[0.002, "greenbomb"],
		[0.0001, "starkillers"],
		[0.0001, "fury"],
		[0.0012, "handofmidas"],
		[0.007, "harbringer"],
		[0.008, "oozingterror"],
		[0.001, "open", "armorx"],
		[0.0001, "cxjar", 1, "hairdo609"],
	],
	candy0v2: [
		[0.12, "lantern"],
		[1, "gphelmet"],
		[1, "throwingstars"],
		[2, "pumpkinspice"],
		[0.1, "candy0v2", 5],
		[1, "open", "weaponofthedead"],
		[0.008, "mysterybox"],
		[0.002, "starkillers"],
		[0.002, "swirlipop"],
		[0.002, "greenbomb"],
		[0.001, "fury"],
		[0.1, "open", "armorx"],
	],
	candy1v2: [
		[0.03, "lantern"],
		[0.8, "phelmet"],
		[4.5, "smoke"],
		[4.5, "pumpkinspice"],
		[0.4, "candy0v2"],
		[0.002, "swirlipop"],
		[0.002, "greenbomb"],
		[0.0012, "starkillers"],
		[0.0012, "fury"],
		[0.0012, "handofmidas"],
		[0.004, "harbringer"],
		[0.001, "open", "armorx"],
	],
	candy0v3: [
		[1, "gold", 480000],
		[0.001, "vblood"],
		[0.12, "lantern"],
		[0.1, "talkingskull"],
		[1, "jacko"],
		[0.1, "gphelmet"],
		[1, "throwingstars"],
		[2, "pumpkinspice"],
		[0.1, "candy0v3", 5],
		[1, "open", "weaponofthedead"],
		[0.008, "mysterybox"],
		[0.002, "starkillers"],
		[0.002, "swirlipop"],
		[0.002, "greenbomb"],
		[0.001, "fury"],
		[0.1, "open", "armorx"],
	],
	candy1v3: [
		[1, "gold", 80000],
		[0.03, "lantern"],
		[0.8, "phelmet"],
		[4.5, "smoke"],
		[4.5, "pumpkinspice"],
		[0.4, "candy0v3"],
		[0.002, "swirlipop"],
		[0.002, "greenbomb"],
		[0.0012, "starkillers"],
		[0.0012, "fury"],
		[0.0012, "handofmidas"],
		[0.004, "harbringer"],
		[0.001, "open", "armorx"],
	],
	abtesting: [
		[1, "pvptoken"],
		[1, "pvptoken", 2],
		[1, "pvptoken", 3],
		[0.5, "pvptoken", 4],
		[0.25, "pvptoken", 5],
		[0.125, "pvptoken", 6],
		[0.0675, "pvptoken", 20],
		[0.0025, "fury"],
	],
	abtesting_loser: [
		[1, "pvptoken"],
		[0.5, "empty"],
	],
	weaponofthedead: [
		[1, "bowofthedead"],
		[1, "swordofthedead"],
		[1, "maceofthedead"],
		[1, "pmaceofthedead"],
		[1, "staffofthedead"],
		[1, "daggerofthedead"],
	],
	bugbountybox: [[1, "glitch"]],
	apologybox: [[1, "glitch"]],
	f1: [
		[14, "coat1"],
		[22, "helmet1"],
		[20, "pants1"],
		[22, "gloves1"],
		[14, "shoes1"],
		[0.5, "open", "lglitch"],
	],
	m1: [
		[200, "gemfragment"],
		[1, "bronzenugget"],
		[0.5, "goldnugget"],
		[0.1, "platinumnugget"],
		//[0.5,"open","glitch"],
		[0.1, "cxjar", 1, "hearts_single"],
	],
	m2: [
		[100, "empty"],
		[10, "wbook0"],
		[0.1, "wbook1"],
	],
	armorbox: [
		[14, "coat1"],
		[22, "helmet1"],
		[20, "pants1"],

		[1, "hhelmet"], //tier3
		[0.8, "harmor"],
		[1, "hpants"],
		[1.1, "hgloves"],
		[0.5, "hboots"],

		[22, "gloves1"],

		[0.1, "xhelmet"], //tier4
		[0.08, "xarmor"],
		[0.1, "xpants"],
		[0.11, "xgloves"],
		[0.05, "xboots"],

		[0.005, "fury"],
		[0.005, "starkillers"],

		[14, "shoes1"],
	],
	armorx: [
		[1, "hhelmet"], //tier3
		[0.8, "harmor"],
		[1, "hpants"],
		[1.1, "hgloves"],
		[0.5, "hboots"],
		[0.1, "xhelmet"], //tier4
		[0.08, "xarmor"],
		[0.1, "xpants"],
		[0.11, "xgloves"],
		[0.05, "xboots"],
	],
	mysterybox: [
		[70, "open", "armorx"],
		[20, "scroll3"],
		[4, "cscroll3"],
		[1, "warpvest"],
		[1, "scroll4"],
	],
	test: [
		[1, "armorbox"],
		[1, "open", "lightmage"],
	],
	lightmage: [
		[1, "hpot0"],
		[1, "mpot0"],
	],
	weaponbox: [
		[1, "throwingstars"],
		[0.05, "harbringer"],
		[0.04, "oozingterror"],
		[1.4, "t2bow"],
		[1, "basher"],
		[1, "spear"],
		[1, "dagger"],
		[0.5, "pmace"],
		[1, "fireblade"],
		[0.8, "firestaff"],
		[0.8, "firebow"], // Added firebow [2024/04/12]
		[0.04, "t3bow"],
		[0.02, "hammer"],
		[0.1, "rapier"],
		[1, "sword"],
		[0.2, "crossbow"],
	],
	jewellerybox: [
		[1, "hpamulet"],
		[1, "hpbelt"],
	],
	quiver: [
		[1, "leather"],
		[0.5, "leather"],
	],
	troll: [
		[100, "tshirt0"],
		[100, "tshirt1"],
		[100, "tshirt2"],
		[20, "tshirt3"],
		[10, "tshirt4"],
		[0.1, "tshirt88"],
		[1, "tshirt6"],
		[1, "tshirt7"],
		[0.8, "tshirt8"],
		[0.8, "tshirt9"],
		[0.0001, "luckyt"],
	],
	skins: {
		//gold 0.05 - perfect ones
		gold: [],
		//silver 0.1 - good ones
		silver: ["mwarrior_cool", "mnwarrior"],
		//bronze 0.80 - nice/usable ones
		bronze: [],
		//normal 0.05 - mostly NPC's
		normal: [],
	},
	cosmo0: [
		//[1.0,"cxbundle","rogueb"],
		//[1,"cx","lchar1b"],
		[1.0 / 2, "cx", "marmor10a"],
		[1.0, "cx", "marmor10b"],
		[1.0 / 1.2, "cx", "marmor10c"],
		[1.0, "cx", "marmor10g"],
		[1.0, "cx", "marmor10h"],
		[1.0, "cx", "marmor11a"],
		[1.0 / 2, "cx", "marmor11b"],
		[1.0, "cx", "marmor11c"],
		[1.0 / 2, "cx", "marmor11d"],
		[1.0 / 2, "cx", "marmor11e"],
		[1.0, "cx", "marmor11f"],
		[1.0, "cx", "marmor11g"],
		[1.0, "cx", "marmor11h"],
		[1.0 / 2, "cx", "marmor1b"],
		[1.0 / 2, "cx", "marmor1c"],
		[1.0, "cx", "marmor2a"],
		[1.0, "cx", "marmor2b"],
		[1.0 / 5, "cx", "marmor2e"],
		[1.0 / 2, "cx", "marmor2f"],
		[1.0, "cx", "marmor2g"],
		[1.0 / 10, "cx", "marmor2h"],
		[1.0, "cx", "marmor3a"],
		[1.0, "cx", "marmor3b"],
		[1.0, "cx", "marmor3c"],
		[1.0, "cx", "marmor3d"],
		[1.0, "cx", "marmor3g"],
		[1.0, "cx", "marmor4c"],
		[1.0, "cx", "marmor4d"],
		[1.0 / 3, "cx", "marmor4e"],
		[1.0, "cx", "marmor4g"],
		[1.0 / 1.2, "cx", "marmor4h"],
		[1.0 / 10, "cx", "marmor5b"],
		[1.0, "cx", "marmor5c"],
		[1.0, "cx", "marmor5f"],
		[1.0, "cx", "marmor5g"],
		[1.0, "cx", "marmor5h"],
		[1.0 / 3, "cx", "marmor5e"],
		[1.0, "cx", "marmor6g"],
		[1.0, "cx", "marmor6h"],
		[1.0, "cx", "marmor7a"],
		[1.0, "cx", "marmor7b"],
		[1.0, "cx", "marmor7c"],
		[1.0, "cx", "marmor7d"],
		[1.0, "cx", "marmor7e"],
		[1.0, "cx", "marmor7f"],
		[1.0, "cx", "marmor7g"],
		[1.0, "cx", "marmor7h"],
		[1.0, "cx", "marmor8a"],
		[1.0, "cx", "marmor8b"],
		[1.0, "cx", "marmor8c"],
		[1.0, "cx", "marmor8d"],
		[1.0, "cx", "marmor8e"],
		[1.0, "cx", "marmor8f"],
		[1.0, "cx", "marmor8g"],
		[1.0, "cx", "marmor8h"],
		[1.0 / 3, "cx", "marmor9a"],
		[1.0 / 5, "cx", "marmor9b"],
		[1.0, "cx", "marmor9c"],
		[1.0, "cx", "marmor9d"],
		[1.0 / 10, "cx", "marmor9e"],
		[1.0 / 9, "cx", "marmor9f"],
		[1.0 / 12, "cx", "marmor9g"],
		[1.0 / 3, "cx", "marmor9h"],
		[1.0, "cx", "sarmor1a"],
		[1.0, "cx", "sarmor1c"],
		[1.0, "cx", "sarmor1d"],
		[1.0, "cx", "sarmor1e"],
		[1.0, "cx", "sarmor1f"],
		[1.0, "cx", "sarmor1g"],
		[1.0, "cx", "sarmor2a"],
		[1.0, "cx", "sarmor2b"],
		[1.0, "cx", "sarmor2c"],
		[1.0 / 32, "cx", "mbody1a"],
		[1.0 / 4, "cx", "mbody1b"],
		[1.0 / 8, "cx", "mbody1c"],
		[1.0, "cx", "mbody1d"],
		[1.0 / 5, "cx", "mbody1e"],
		[1.0, "cx", "mbody1f"],
		[1.0 / 3, "cx", "mbody1g"],
		[1.0, "cx", "mbody1h"],
		[1.0, "cx", "mbody2a"],
		[1.0, "cx", "mbody2d"],
		[1.0, "cx", "mbody2e"],
		[1.0 / 20, "cx", "mbody2f"],
		[1.0 / 12, "cx", "mbody3a"],
		[1.0 / 16, "cx", "mbody3b"],
		[1.0 / 48, "cx", "mbody3d"],
		[1.0 / 72, "cx", "mbody3e"],
		[1.0 / 1.2, "cx", "mbody4a"],
		[1.0 / 5, "cx", "mbody4e"],
		[1.0, "cx", "mbody4g"],
		[1.0, "cx", "mbody4d"],
		[1.0 / 10, "cx", "mbody4h"],
		[1.0 / 10, "cx", "mbody5a"],
		[1.0 / 10, "cx", "mbody5c"],
		[1.0 / 6, "cx", "mbody5d"],
		[1.0 / 10, "cx", "mbody6a"],
		[1.0, "cx", "sbody1d"],
		[1.0, "cx", "sbody1e"],
		[1.0 / 12, "cxbundle", "pinkb"],
		[1.0 / 40, "cxbundle", "blackw"],
	],
	cosmo1: [
		[1, "cxbundle", "headroundbrown"],
		[1, "cxbundle", "headroundred"],
		[1, "cxbundle", "headroundgold"],
		[1, "cxbundle", "headroundgreen"],
		[1, "cxbundle", "headroundblue"],
		[1, "cxbundle", "headroundslate"],
		[1, "cxbundle", "headroundpale"],
		[1, "cx", "makeup130"],
		[1, "cxbundle", "headsoftwarm"],
		[1, "cxbundle", "headsoftbrown"],
		[1, "cxbundle", "headsoftgold"],
		[1, "cxbundle", "headsoftred"],
		[1, "cx", "nfmakeup11"],
		[1, "cxbundle", "headsoftbrightgreen"],
		[1, "cxbundle", "headsoftmuted"],
		[1, "cxbundle", "headbeards"],
		[1, "cxbundle", "headaliens"],
		[1, "cxbundle", "headorcs"],
		[1, "cxbundle", "headfins"],
		[1, "cxbundle", "headelves"],
		[1, "cxbundle", "headmice"],
		[1, "cxbundle", "headwolves"],
		[1, "cxbundle", "headyetis"],
		[1, "cxbundle", "headbones"],
		[1, "cx", "makeup120"],
		[1, "cx", "cyclops0"],
		[1, "cx", "eyehead0"],
		[1, "cx", "mimichead0"],
		[1, "cx", "slimehead0"],
		[1, "cx", "lanternhead0"],
		[1, "cx", "lavaglasshead0"],
		[1, "cx", "stormhead0"],
	],
	cosmo2: [],
	cosmo3: [],
	cosmo4: [
		[1, "open", "cosmo4_face"],
		[1, "open", "cosmo4_chin"],
		[1, "open", "cosmo4_makeup"],
		[1, "open", "cosmo4_back"],
		[1, "open", "cosmo4_tail"],
	],
	cosmo4_face: [
		[1, "cx", "bwglasses"],
		[1, "cx", "face100"],
		[1, "cx", "face101"],
		[1, "cx", "face102"],
		[1, "cx", "face103"],
		[1, "cx", "face104"],
		[1, "cx", "face105"],
		[1, "cx", "face106"],
		[1, "cx", "face107"],
		[1, "cx", "face108"],
		[1, "cx", "face109"],
		[1, "cx", "face110"],
		[1, "cx", "tortoise_g"],
	],
	cosmo4_chin: [
		[1, "cx", "beard100"],
		[1, "cx", "beard101"],
		[1, "cx", "beard102"],
		[1, "cx", "beard103"],
		[1, "cx", "beard104"],
		[1, "cx", "beard105"],
		[1, "cx", "beard106"],
		[1, "cx", "beard107"],
		[1, "cx", "beard108"],
		[1, "cx", "beard109"],
		[1, "cx", "beard110"],
		[1, "cx", "beard111"],
		[1, "cx", "beard113"],
		[1, "cx", "beard114"],
		[1, "cx", "mask100"],
		[1, "cx", "mask101"],
		[1, "cx", "mask102"],
		[1, "cx", "mask103"],
	],
	cosmo4_makeup: [
		[1, "cx", "bbeyes"],
		[1, "cx", "facemakeup00"],
		[1, "cx", "facemakeup01"],
		[1, "cx", "facemakeup03"],
		[1, "cx", "facemakeup04"],
		[1, "cx", "facemakeup05"],
		[1, "cx", "facemakeup06"],
		[1, "cx", "facemakeup07"],
	],
	cosmo4_back: [
		[1, "cx", "backpacks00"],
		[1, "cx", "backpacks01"],
		[1, "cx", "backpacks02"],
		[1, "cx", "backpacks03"],
		[1, "cx", "backpacks04"],
		[1, "cx", "backpacks200"],
		[1, "cx", "backpacks201"],
		[1, "cx", "wings100"],
		[1, "cx", "wings101"],
		[1, "cx", "wings103"],
		[1, "cx", "wings104"],
		[1, "cx", "wings300"],
		[1, "cx", "wings301"],
		[1, "cx", "wings302"],
		[1, "cx", "wings303"],
		[1, "cx", "wings304"],
	],
	cosmo4_tail: [
		[1, "cx", "tail100"],
		[1, "cx", "tail200"],
		[1, "cx", "tail300"],
	],
	cosmo5: [
		[0.1, "cx", "halo"],
		[1, "cx", "gravestonea"],
		[1, "cx", "xgravestone0"],
		[1, "cx", "xgravestone1"],
		[0.1, "cx", "xgravestone2"],
		[1, "cx", "xgravestone3"],
		[1, "cx", "xgravestone4"],
		[0.2, "cx", "fart"],
		[1, "cx", "wiggle"],
		[1, "cx", "headwiggle"],
		[1, "cx", "joy"],
		[1, "cx", "jump"],
		[0.1, "cx", "superjump"],
		[1, "cx", "highfive"],
		[1, "cx", "boop"],
		[0.35, "cx", "spotlight"],
		[0.5, "cx", "pocketstorm"],
		[0.1, "cx", "mirrordance"],
	],
};

// Keep the established gift rewards intact; the anniversary opens that same pool.
drops.anniversary_legacy = drops.gift1.map(function (entry) { return entry.slice(); });
// Equipment has 96% of the cake pool; each anniversary hat has an actual 1% chance.
drops.sixcake = drops.anniversary_equipment.map(function (entry) {
	var drop = entry.slice();
	drop[0] *= 0.96;
	return drop;
}).concat([
	[1, "cx", "aniv0"],
	[1, "cx", "aniv1"],
	[1, "cx", "aniv2"],
	[1, "cx", "aniv3"],
]);

// The elemental mage chain previously had no item drops. Void Thread gives
// those encounters a deterministic crafting reward without adding direct gear.
for (var xmage of ["xmagen", "xmagefi", "xmagefz"]) {
	drops.monsters[xmage] = (drops.monsters[xmage] || []).concat([[1, "voidthread", 3]]);
}
drops.monsters.xmagex.push([1, "voidthread", 6]);

// Populate cosmo2 - hairdo combinations
var cosmo2_data = [
	[1, 25],
	[2, 25],
	[3, 25],
	[4, 25],
	[5, 22],
	[6, 6],
];
for (var i = 0; i < cosmo2_data.length; i++) {
	var n = cosmo2_data[i][0],
		nm = cosmo2_data[i][1];
	for (var num = 0; num < nm; num++) {
		var key = "" + n + ("0" + num).slice(-2);
		if (["122", "203", "404"].indexOf(key) != -1) continue;
		drops["cosmo2"].push([1, "cx", "hairdo" + n + ("0" + num).slice(-2)]);
	}
}

drops["cosmo2"].push([1.0 / 2, "cx", "hairdo122"]);
drops["cosmo2"].push([1.0 / 3, "cx", "hairdo404"]);
drops["cosmo2"].push([1.0 / 10, "cx", "hairdo203"]);

// Populate cosmo3 - hat combinations
var cosmo3_data = [
	[1, 16],
	[2, 25],
	[3, 24],
	[4, 8],
];
for (var i = 0; i < cosmo3_data.length; i++) {
	var n = cosmo3_data[i][0],
		nm = cosmo3_data[i][1];
	for (var num = 0; num < nm; num++) {
		var key = "" + n + ("0" + num).slice(-2);
		if (["100", "114", "115", "102", "106", "113", "310", "309", "318", "400", "405"].indexOf(key) != -1) continue;
		drops["cosmo3"].push([1, "cx", "hat" + n + ("0" + num).slice(-2)]);
	}
}

drops["cosmo3"].push([1.0 / 2, "cx", "hat106"]);
drops["cosmo3"].push([1.0 / 3, "cx", "hat310"]);
drops["cosmo3"].push([1.0 / 5, "cx", "hat102"]);
drops["cosmo3"].push([1.0 / 8, "cx", "hat318"]);
drops["cosmo3"].push([1.0 / 10, "cx", "hat113"]);
drops["cosmo3"].push([1.0 / 12, "cx", "hat309"]);
drops["cosmo3"].push([1.0 / 12, "cx", "hat400"]);
drops["cosmo3"].push([1.0 / 12, "cx", "hat405"]);

// Normalize comma-separated keys (sort them)
var keys_to_fix = Object.keys(drops);
for (var i = 0; i < keys_to_fix.length; i++) {
	var key = keys_to_fix[i];
	if (key.indexOf(",") != -1) {
		var t = drops[key];
		delete drops[key];
		var parts = key.split(",");
		parts.sort();
		key = parts.join(",");
		drops[key] = t;
	}
}

// Populate glitch drop table
for (var name in items) {
	if (!items[name]["ignore"] && !items[name]["exclusive"]) {
		if (items[name]["grades"] && ((items[name]["upgrade"] && items[name]["grades"][2] < 8) || (items[name]["compound"] && items[name]["grades"][2] < 3))) {
			drops["glitch"].push([0.1, name]);
		} else if (items[name]["grades"] && items[name]["grades"][2] == 0) {
			drops["glitch"].push([0.1, name]);
		} else if (items[name]["grades"] && items[name]["grades"][1] == 0) {
			drops["glitch"].push([0.25, name]);
		} else {
			drops["glitch"].push([1, name]);
		}
	}
}

// Populate lglitch drop table
for (var name in items) {
	if (!("g" in items[name])) {
		console.log("drops.js: missing 'g' for", name);
	}
	if (!items[name]["ignore"] && !items[name]["exclusive"]) {
		if ((items[name]["grades"] && ((items[name]["upgrade"] && items[name]["grades"][2] < 8) || (items[name]["compound"] && items[name]["grades"][2] < 3))) || (items[name]["g"] || 0) > 5000000) {
			drops["lglitch"].push([0.01, name]);
		} else if (items[name]["grades"] && items[name]["grades"][2] == 0) {
			drops["lglitch"].push([0.05, name]);
		} else if ((items[name]["grades"] && items[name]["grades"][1] == 0) || (items[name]["g"] || 0) > 50000) {
			drops["lglitch"].push([0.1, name]);
		} else {
			drops["lglitch"].push([1, name]);
		}
	}
}

drops["glitch"].push([5, "glitch", 2]);
drops["monsters"]["cutebee"] = [[1, "open", "lglitch"]];
drops["monsters"]["cutebee"].push([1, "funtoken"]);
//drops["candy0"]=JSON.parse(JSON.stringify(drops["gem0"]));
//drops["candy0"].push([2,"phelmet"]);
//drops["candy1"]=JSON.parse(JSON.stringify(drops["gem1"]));
//drops["candy1"].push([0.32,"phelmet"]);

if (typeof module !== "undefined") module.exports = { drops: drops };


// Weighted encounter rewards use chest_exchange and the ordinary item creation path.
drops.cave_parcel=[[50,"cave_amber",1],[22,"cave_amber",2],[10,"scroll1"],[5,"gem1"],[2,"cave_locktooth"],[1,"cave_mothsteps"],[5,"cave_tunnelaxe"],[5,"cave_reedscythe"]];
drops.cave_rescue=[[60,"cave_amber",2],[20,"cave_amber",3],[10,"gem1"],[3,"cave_counterweight"],[2,"cave_mothsteps"],[5,"cave_tunnelaxe"]];
drops.cave_boss=[[55,"cave_amber",3],[15,"cave_locktooth"],[12,"cave_counterweight"],[8,"cave_mothsteps"],[10,"cave_tunnelaxe"]];
drops.cave_finish=[[45,"cave_amber",5],[15,"cave_locktooth"],[15,"cave_counterweight"],[10,"cave_mothsteps"],[5,"cave_loaded_die"],[10,"cave_tunnelaxe"]];
drops.cave_darkmage=[[1,"cave_blackstaff"]];
drops.cave_rogue_weapon=[[1,"cave_backstabber"]];
for(var cave_monster of ["cave_bat","cave_rat","cave_crab","cave_guard","cave_wolf"])
 drops.monsters[cave_monster]=[[0.08,"cave_amber",1]];


// Quiet hollows pay once per cleared wave, at most three waves each.
drops.cave_farm=[[57,"cave_amber",1],[20,"cave_amber",2],[10,"scroll1"],[3,"cave_locktooth"],[2,"cave_mothsteps"],[4,"cave_tunnelaxe"],[4,"cave_reedscythe"]];

// Local cave creatures supply existing crafts; no ordinary-world rare pool is inherited.
drops.monsters.cave_spider=[[0.08,"cave_amber",1],[0.03,"spidersilk",1]];
drops.monsters.cave_scorpion=[[0.08,"cave_amber",1],[0.03,"cscale",1]];
drops.monsters.cave_snake=[[0.08,"cave_amber",1],[0.03,"snakeoil",1]];
drops.monsters.cave_broodmother=[[1,"cave_amber",1],[0.1,"spidersilk",1]];

drops.cave_finish_bonus=[[0.001,"cave_deepaxe"],[0.001,"cave_ambercoat"]];
