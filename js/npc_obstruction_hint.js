var npc_obstruction_hints = [],
	npc_obstruction_hints_enabled = storage_get("npc_obstruction_hints") != "off";

let cachedCanvasLayout = null;

function hide_npc_obstruction_hints(startIndex = 0) {
	for (let i = startIndex; i < npc_obstruction_hints.length; i++) {
		const button = npc_obstruction_hints[i];
		if (button.style.display !== "none") button.style.display = "none";
	}
}

function has_visible_npc_obstruction_hint() {
	return npc_obstruction_hints.some((button) => button.style.display !== "none");
}

function invalidate_npc_obstruction_hint_layout() {
	cachedCanvasLayout = null;
	for (const button of npc_obstruction_hints) {
		button._hintMeasuredLabel = null;
		button._hintWidth = 0;
		button._hintHeight = 0;
	}
}

// Re-measure hint buttons if the custom pixel font finishes loading after a button was shown
if (typeof document !== "undefined") {
	document.fonts?.addEventListener?.("loadingdone", invalidate_npc_obstruction_hint_layout);
}

function get_npc_hint_canvas_layout() {
	const zoom = 1 + (window.browser_zoom || 0) / 100;
	const screenWidth = renderer.screen.width;
	const screenHeight = renderer.screen.height;
	const hasMatchingCache =
		cachedCanvasLayout &&
		cachedCanvasLayout.view === renderer.view &&
		cachedCanvasLayout.zoom === zoom &&
		cachedCanvasLayout.screenWidth === screenWidth &&
		cachedCanvasLayout.screenHeight === screenHeight;
	if (hasMatchingCache) return cachedCanvasLayout;

	const screen = renderer.view.getBoundingClientRect();
	// Fixed button positions and offset sizes use layout pixels, before page zoom.
	cachedCanvasLayout = {
		view: renderer.view,
		zoom,
		screenWidth,
		screenHeight,
		canvas: {
			left: screen.left / zoom,
			right: screen.right / zoom,
			top: screen.top / zoom,
			bottom: screen.bottom / zoom,
		},
		scaleX: screen.width / (screenWidth * zoom),
		scaleY: screen.height / (screenHeight * zoom),
	};
	return cachedCanvasLayout;
}

function create_npc_obstruction_hint_button() {
	const button = document.createElement("button");
	button.type = "button";
	button.className = "gamebutton npc-obstruction-hint";
	button.style.cssText =
		"position:fixed;z-index:97;pointer-events:auto;font:24px/24px var(--pixel-font, pixel),monospace;color:white;background:black;border:4px solid gray;padding:6px 10px;white-space:pre-line;cursor:pointer;touch-action:none";
	// Keep pointer input (including move-with-mouse) out of the game canvas.
	["pointerdown", "pointerup", "pointermove", "mousedown", "mouseup", "touchstart", "touchend", "mousemove", "touchmove"].forEach((type) => {
		button.addEventListener(type, (event) => {
			event.stopPropagation();
		});
	});
	button.onclick = function (event) {
		event.preventDefault();
		event.stopPropagation();
		const npc = this.npc;
		if (
			proximity_guides &&
			npc_obstruction_hints_enabled &&
			character &&
			!character.rip &&
			this.style.display !== "none" &&
			Object.keys(entities).some((id) => entities[id] === npc) &&
			distance(npc, character) < 300
		)
			npc.onrclick();
	};
	document.body.appendChild(button);
	npc_obstruction_hints.push(button);
	return button;
}

function set_npc_obstruction_hints(enabled, just_ui) {
	npc_obstruction_hints_enabled = !!enabled;
	if (!just_ui) storage_set("npc_obstruction_hints", enabled ? "on" : "off");
	$(".npc-hints-state")
		.text(enabled ? phrase("services.npc_obstruction_hint.enabled") : phrase("services.npc_obstruction_hint.disabled"))
		.css("color", enabled ? "green" : "#F54423");
	if (!enabled) hide_npc_obstruction_hints();
}

function npc_hint_bounds(sprite, include_name) {
	if (no_graphics) return;
	// Use the clickable body, excluding names, speech and other sprite children.
	var frame = sprite.texture && (sprite.texture.orig || sprite.texture.frame),
		rect = sprite.hitArea;
	if (!rect && frame && sprite.anchor) rect = { x: -frame.width * sprite.anchor.x, y: -frame.height * sprite.anchor.y, width: frame.width, height: frame.height };
	if (!rect || !rect.width || !rect.height) return;
	var transform = sprite.worldTransform,
		points = [
			[rect.x, rect.y],
			[rect.x + rect.width, rect.y],
			[rect.x, rect.y + rect.height],
			[rect.x + rect.width, rect.y + rect.height],
		],
		xs = [],
		ys = [];
	points.forEach(function (point) {
		xs.push(transform.a * point[0] + transform.c * point[1] + transform.tx);
		ys.push(transform.b * point[0] + transform.d * point[1] + transform.ty);
	});
	var bounds = { left: Math.min.apply(Math, xs), right: Math.max.apply(Math, xs), top: Math.min.apply(Math, ys), bottom: Math.max.apply(Math, ys) };
	if (include_name && sprite.name_tag && sprite.name_tag.visible && sprite.name_tag.worldAlpha) {
		var name = sprite.name_tag.getBounds(true);
		if (name.width && name.height) {
			bounds.left = Math.min(bounds.left, name.x);
			bounds.right = Math.max(bounds.right, name.x + name.width);
			bounds.top = Math.min(bounds.top, name.y);
			bounds.bottom = Math.max(bounds.bottom, name.y + name.height);
		}
	}
	return bounds;
}

function obstructed_npcs() {
	if (no_graphics) return;
	if (!proximity_guides || !npc_obstruction_hints_enabled || !character || character.rip) return [];
	var all = Object.keys(entities).map(function (id) {
			return entities[id];
		}),
		players = all.filter(function (entity) {
			return entity !== character && entity.type == "character" && !entity.npc && entity.parent && entity.visible && entity.worldAlpha;
		}),
		result = [];
	all.forEach(function (npc) {
		if (!npc.npc || !npc.onrclick || !npc.parent || !npc.visible || !npc.worldAlpha || distance(npc, character) >= 300) return;
		var definition = G.npcs[npc.npc] || {};
		// Any stationary NPC can need a notice; citizens and roaming NPCs stay quiet.
		if (definition.role == "citizen" || definition.moving || definition.movable || npc.citizen || npc.moving) return;
		var body = npc_hint_bounds(npc);
		if (!body) return;
		var blocked = players.some(function (player) {
			// Match the world's front-to-back sorting, including the stand offset.
			if ((player.real_y === undefined ? player.y : player.real_y) + (player.stand ? 3 : 0) - (player.y_disp || 0) < (npc.real_y === undefined ? npc.y : npc.real_y) - (npc.y_disp || 0)) return false;
			var covers = [player];
			if (player.stand && player.standed && player.standed.visible) covers.push(player.standed);
			return covers.some(function (sprite) {
				var cover = npc_hint_bounds(sprite);
				if (!cover) return false;
				var width = Math.min(body.right, cover.right) - Math.max(body.left, cover.left),
					height = Math.min(body.bottom, cover.bottom) - Math.max(body.top, cover.top);
				return width > 0 && height > 0 && width * height >= (body.right - body.left) * (body.bottom - body.top) * 0.2;
			});
		});
		if (blocked) result.push({ npc: npc, bounds: body });
	});
	return result;
}

function npc_hint_position(canvas, w, h, x, y, obstacles) {
	var min_x = Math.ceil(canvas.left + 8),
		max_x = Math.floor(canvas.right - w - 8),
		min_y = Math.ceil(canvas.top + 8),
		max_y = Math.floor(canvas.bottom - h - 8);
	if (min_x > max_x || min_y > max_y) return;
	var preferred_left = Math.max(min_x, Math.min(max_x, Math.round(x - w / 2))),
		preferred_top = Math.max(min_y, Math.min(max_y, Math.round(y - h - 104))),
		xs = [preferred_left],
		ys = [preferred_top],
		best,
		score = Infinity;
	function check(left, top) {
		var cost = (left - preferred_left) * (left - preferred_left) + (top - preferred_top) * (top - preferred_top);
		if (
			cost >= score ||
			obstacles.some(function (rect) {
				return left < rect.right + 8 && left + w + 8 > rect.left && top < rect.bottom + 8 && top + h + 8 > rect.top;
			})
		) return;
		best = { left: left, right: left + w, top: top, bottom: top + h };
		score = cost;
	}
	check(preferred_left, preferred_top);
	if (best) return best;
	// The nearest free position lies at the viewport or an obstacle's edge.
	xs.push(min_x, max_x);
	ys.push(min_y, max_y);
	obstacles.forEach(function (rect) {
		xs.push(Math.ceil(rect.right + 8), Math.floor(rect.left - w - 8));
		ys.push(Math.ceil(rect.bottom + 8), Math.floor(rect.top - h - 8));
	});
	xs.forEach(function (left) {
		if (left < min_x || left > max_x) return;
		ys.forEach(function (top) {
			if (top >= min_y && top <= max_y) check(left, top);
		});
	});
	return best;
}

function update_npc_obstruction_hint() {
	if (no_graphics || no_html || !renderer?.view) return;

	// Check for blocked NPCs before measuring the page so quiet frames do no layout work
	const targets = obstructed_npcs();
	if (!targets.length) {
		hide_npc_obstruction_hints();
		return;
	}
	targets.sort((a, b) => a.bounds.top - b.bounds.top || a.bounds.left - b.bounds.left);

	// Collect on-screen NPCs and doors that buttons must avoid covering
	const layout = get_npc_hint_canvas_layout();
	const canvas = layout.canvas;
	const scaleX = layout.scaleX;
	const scaleY = layout.scaleY;
	const obstacles = [];
	Object.keys(entities)
		.map((id) => entities[id])
		.filter((sprite) => sprite.npc)
		.concat(window.map_npcs || [], window.map_doors || [])
		.forEach((sprite) => {
			if (!sprite.parent || !sprite.visible || !sprite.worldAlpha) return;
			const bounds = npc_hint_bounds(sprite, true);
			if (!bounds) return;
			const rect = {
				left: canvas.left + bounds.left * scaleX,
				right: canvas.left + bounds.right * scaleX,
				top: canvas.top + bounds.top * scaleY,
				bottom: canvas.top + bounds.bottom * scaleY,
			};
			if (rect.right + 8 > canvas.left && rect.left - 8 < canvas.right && rect.bottom + 8 > canvas.top && rect.top - 8 < canvas.bottom) obstacles.push(rect);
		});

	// Prepare buttons and update changed labels before reading any button sizes
	const candidates = [];
	const unmeasured = [];
	for (const target of targets) {
		const x = canvas.left + ((target.bounds.left + target.bounds.right) / 2) * scaleX;
		const y = canvas.top + target.bounds.top * scaleY;
		if (x < canvas.left || x > canvas.right || y < canvas.top || y > canvas.bottom) continue;

		const button = npc_obstruction_hints[candidates.length] || create_npc_obstruction_hint_button();
		button.npc = target.npc;
		const definition = G.npcs[target.npc.npc] || {};
		const label = phrase("services.npc_obstruction_hint.open-npc", { npc: definition.name || target.npc.name || phrase("services.npc_obstruction_hint.npc") });
		if (button.textContent !== label) button.textContent = label;

		const needsSize = button._hintMeasuredLabel !== label || !button._hintWidth || !button._hintHeight;
		if (needsSize) {
			// Move to top-left before measuring so a button near the right edge does not wrap and save a squished width
			button.style.left = "0px";
			button.style.top = "0px";
			if (button.style.display !== "block") button.style.display = "block";
			unmeasured.push({ button, label });
		}
		candidates.push({ button, x, y });
	}

	// Measure any new or relabeled buttons together in one pass
	for (const entry of unmeasured) {
		entry.button._hintWidth = entry.button.offsetWidth;
		entry.button._hintHeight = entry.button.offsetHeight;
		entry.button._hintMeasuredLabel = entry.label;
	}

	// Position each button using cached sizes, or hide it when no free space fits
	const placed = [];
	for (const candidate of candidates) {
		const { button, x, y } = candidate;
		const position = npc_hint_position(canvas, button._hintWidth, button._hintHeight, x, y, obstacles.concat(placed));
		if (!position) {
			// Do not cover an interaction or leave the canvas when there is no free space.
			if (button.style.display !== "none") button.style.display = "none";
			continue;
		}
		const leftPx = position.left + "px";
		const topPx = position.top + "px";
		if (button.style.display !== "block") button.style.display = "block";
		if (button.style.left !== leftPx) button.style.left = leftPx;
		if (button.style.top !== topPx) button.style.top = topPx;
		placed.push(position);
	}
	hide_npc_obstruction_hints(candidates.length);
}
