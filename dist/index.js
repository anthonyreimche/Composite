//#region src/params.ts
var e = "composite", t = `${e}.layer`, n = `${e}.panel`, r = `${e}.use`, i = "overlay", a = "place", o = "placement", s = "sourceName", c = (e) => `${t}.${e}`, l = {
	overlay: c(i),
	place: c(o),
	name: c(s),
	opacity: c("opacity"),
	mode: c("mode")
}, u = {
	x: .5,
	y: .5,
	scale: 100,
	angle: 0
}, d = {
	centre: {
		min: -.5,
		max: 1.5
	},
	scale: {
		min: 1,
		max: 400,
		step: 1
	},
	angle: {
		min: -180,
		max: 180,
		step: .1
	},
	opacity: {
		min: 0,
		max: 100,
		step: 1
	}
}, f = /^[A-Za-z0-9_-]{1,64}$/, p = (e) => typeof e == "number" && Number.isFinite(e), m = (e, t, n) => Math.min(n, Math.max(t, e)), h = (e, t, n) => p(e) ? m(e, t.min, t.max) : n;
function g(e) {
	let t = e?.[l.overlay];
	return typeof t == "string" && f.test(t) ? t : null;
}
function _(e) {
	let t = e?.[l.name];
	return typeof t == "string" && t.length > 0 ? t : null;
}
function v(e) {
	let t = e?.[l.place], n = typeof t == "object" && t ? t : {};
	return {
		x: h(n.x, d.centre, u.x),
		y: h(n.y, d.centre, u.y),
		scale: h(n.scale, d.scale, u.scale),
		angle: h(n.angle, d.angle, u.angle)
	};
}
function y(e) {
	return h(e?.[l.opacity], d.opacity, 0);
}
function b(e) {
	let t = e?.[l.mode];
	return Number.isInteger(t) && t >= 0 && t < 16 ? t : 0;
}
function x(e, t, n) {
	let r = {
		[l.overlay]: t,
		[l.name]: n
	};
	return y(e) < .5 && (r[l.opacity] = 100), r;
}
function S() {
	return Object.fromEntries(Object.values(l).map((e) => [e, void 0]));
}
//#endregion
//#region src/placement.ts
var C = Math.PI / 180, w = (e) => Math.round(e * 100) / 100, T = (e) => ((e + 180) % 360 + 360) % 360 - 180;
function ee(e, t) {
	let { region: n, inverse: r, forward: i } = e;
	return {
		region: n,
		inverse: r,
		forward: i,
		photoAspect: t,
		aspect: n.width * t / n.height
	};
}
function E(e, t) {
	let n = e[6] * t.x + e[7] * t.y + e[8];
	return {
		x: (e[0] * t.x + e[1] * t.y + e[2]) / n,
		y: (e[3] * t.x + e[4] * t.y + e[5]) / n
	};
}
function D(e, t, n) {
	let r = [
		e[0] * t.x + e[1] * t.y + e[2],
		e[3] * t.x + e[4] * t.y + e[5],
		e[6] * t.x + e[7] * t.y + e[8]
	], i = (t) => ((e[t * 3] * r[2] - r[t] * e[6]) * n.x + (e[t * 3 + 1] * r[2] - r[t] * e[7]) * n.y) / (r[2] * r[2]);
	return {
		x: i(0),
		y: i(1)
	};
}
var O = (e, t) => ({
	x: e.region.x + t.x * e.region.width,
	y: e.region.y + t.y * e.region.height
});
function te(e, t) {
	let n = E(e.forward, t);
	return {
		x: (n.x - e.region.x) / e.region.width,
		y: (n.y - e.region.y) / e.region.height
	};
}
function k(e, t) {
	let n = O(t, e), r = E(t.inverse, n), i = t.photoAspect, a = t.region.height, o = D(t.inverse, n, {
		x: a / i,
		y: 0
	}), s = D(t.inverse, n, {
		x: 0,
		y: a
	}), c = {
		x: o.x * i,
		y: o.y
	}, l = {
		x: s.x * i,
		y: s.y
	}, u = Math.sqrt(Math.abs(c.x * l.y - c.y * l.x));
	return {
		x: r.x,
		y: r.y,
		scale: u * e.scale / 100,
		angle: T(e.angle + Math.atan2(c.y, c.x) / C),
		frameAspect: t.aspect
	};
}
function A(e, t) {
	return Math.min(1, e / t);
}
function j(e, t) {
	let n = A(e.frameAspect, t) * e.scale;
	return {
		w: n * t,
		h: n
	};
}
function ne(e, t, n) {
	let r = e.angle * C, i = Math.cos(r) * n.x - Math.sin(r) * n.y, a = Math.sin(r) * n.x + Math.cos(r) * n.y;
	return {
		x: e.x + i / t,
		y: e.y + a
	};
}
function re(e, t, n) {
	let { w: r, h: i } = j(e, n);
	return [
		{
			x: -r / 2,
			y: -i / 2
		},
		{
			x: r / 2,
			y: -i / 2
		},
		{
			x: r / 2,
			y: i / 2
		},
		{
			x: -r / 2,
			y: i / 2
		}
	].map((n) => ne(e, t, n));
}
function ie(e, t, n, r) {
	let { h: i } = j(e, n);
	return ne(e, t, {
		x: 0,
		y: -i / 2 - r
	});
}
var M = (e, t, n) => ({
	x: (t.x - e.x) * n,
	y: t.y - e.y
});
function ae(e, t, n, r, i) {
	let a = M(t, n, i), o = M(t, r, i), s = Math.hypot(a.x, a.y);
	if (s <= 0) return e.scale;
	let c = e.scale * Math.hypot(o.x, o.y) / s;
	return w(Math.min(d.scale.max, Math.max(d.scale.min, c)));
}
function oe(e, t, n, r, i) {
	let a = M(t, n, i), o = M(t, r, i), s = (Math.atan2(o.y, o.x) - Math.atan2(a.y, a.x)) / C;
	return w(T(e.angle + s));
}
var N = 1024;
function se(e, t) {
	let n = (e) => {
		let t = Math.floor(e * N) / N;
		return [t, (e - t) * N];
	};
	return new Float32Array([
		...n(e.x),
		...n(e.y),
		e.scale,
		e.angle / 360,
		t,
		ce,
		e.frameAspect,
		0,
		0,
		0
	]);
}
var ce = .5, le = [
	255,
	0,
	0,
	128
];
function P(e, t) {
	return 4 * e * (t + 1);
}
function ue(e) {
	let { width: t, height: n } = e, r = new Uint8Array(4 * t * (n + 1));
	for (let e = 0; e < t; e++) r.set(le, 4 * e);
	r.set(e.data.subarray(0, 4 * t * n), 4 * t);
	for (let e = 0; e < t * n; e++) r[4 * (t + e) + 3] = 255;
	return {
		data: r,
		width: t,
		height: n + 1,
		format: "rgba8",
		version: 1
	};
}
function F(e, t, n) {
	return {
		data: se(e, t),
		width: 3,
		height: 1,
		format: "rgba16f",
		version: n
	};
}
//#endregion
//#region src/controller.ts
var de = 6144, fe = 67108864;
function pe(e) {
	let t = Math.max(e, 1 / e), n = Math.min(de, Math.floor(Math.sqrt(fe / 4 * t)));
	for (; n > 1 && P(n, Math.ceil(n / t)) > 67108864;) n--;
	return n;
}
var me = { export: !1 }, he = 1.5, ge = 32, _e = (e) => e.length < 2 ? e.join("") : `${e.slice(0, -1).join(", ")} and ${e.at(-1)}`, I = "Composite", ve = class {
	host;
	failures = /* @__PURE__ */ new Set();
	rendering = /* @__PURE__ */ new Map();
	goneNames = /* @__PURE__ */ new Map();
	drawnAspects = /* @__PURE__ */ new Map();
	listeners = /* @__PURE__ */ new Set();
	shown = null;
	version = 0;
	constructor(e) {
		this.host = e;
	}
	onChange(e) {
		return this.listeners.add(e), () => this.listeners.delete(e);
	}
	setFailed(e, t) {
		this.failures.has(e) !== t && (t ? this.failures.add(e) : this.failures.delete(e), this.changed());
	}
	changed() {
		for (let e of this.listeners) e();
	}
	failed(e) {
		return this.failures.has(e);
	}
	drawing(e) {
		return (this.rendering.get(e) ?? 0) > 0;
	}
	setRendering(e, t) {
		let n = (this.rendering.get(e) ?? 0) + t;
		n > 0 ? this.rendering.set(e, n) : this.rendering.delete(e), this.changed();
	}
	provideOverlay = async (e, t, n = {}, r = me) => {
		if (!this.host.photo(e) || t.aborted) return null;
		let i = !r.export;
		i && this.setRendering(e, 1);
		try {
			let n = await this.host.look(e).catch(() => null);
			if (!n || t.aborted) return null;
			let i = pe(this.frameFor(e, n.params).aspect), a = r.export ? i : Math.min(i, this.host.viewEdge()), o = await this.host.renderFrame(e, n.params, {
				...n.paramBag,
				...S()
			}, a), s = o && P(o.width, o.height) <= 67108864 ? o : null;
			if (this.setFailed(e, s === null), !s) return null;
			let c = s.width / s.height;
			return this.drawnAspects.get(e) !== c && (this.drawnAspects.set(e, c), this.changed()), ue(s);
		} finally {
			i && this.setRendering(e, -1);
		}
	};
	overlayAspect(e) {
		let t = this.drawnAspects.get(e);
		if (t) return t;
		let n = this.host.photo(e);
		return n && n.width > 0 && n.height > 0 ? n.width / n.height : null;
	}
	aspectOf(e) {
		if (e === this.host.openPhotoId()) {
			let e = this.host.openAspect();
			if (e && e > 0) return e;
		}
		let t = this.host.photo(e);
		return t && t.width > 0 && t.height > 0 ? t.width / t.height : he;
	}
	frameFor(e, t) {
		let n = this.aspectOf(e);
		return ee(this.host.geometry(t, n), n);
	}
	openFrame() {
		let e = this.host.openPhotoId();
		return e ? this.frameFor(e, this.host.openParams()) : null;
	}
	providePlace = async (e, t, n) => {
		if (!this.host.photo(e) || g(n) === null) return null;
		let r = e === this.host.openPhotoId() ? this.host.openParams() : (await this.host.look(e).catch(() => null))?.params;
		if (!r || t.aborted) return null;
		let i = this.frameFor(e, r);
		return F(k(v(n), i), i.photoAspect, 1);
	};
	syncOpen() {
		let e = this.host.openPhotoId();
		this.shown && this.shown.photoId !== e && this.clearShown();
		let t = this.openFrame();
		if (!e || !t) return;
		let n = this.host.openBag();
		if (g(n) === null) {
			this.clearShown();
			return;
		}
		let r = k(v(n), t), i = `${r.x}|${r.y}|${r.scale}|${r.angle}|${r.frameAspect}|${t.photoAspect}`;
		(this.shown?.photoId !== e || this.shown.sig !== i) && (this.shown = {
			photoId: e,
			sig: i
		}, this.host.setPlaceTexture(e, F(r, t.photoAspect, ++this.version)));
	}
	clearShown() {
		this.shown &&= (this.host.setPlaceTexture(this.shown.photoId, null), null);
	}
	async refusal(e) {
		let t = this.host.openPhotoId();
		if (!t) return "Open a photo in Develop first.";
		if (e === t) return "A photo can't be laid over itself.";
		let n = this.host.photo(e);
		if (!n) return "That photo isn't in the catalogue any more.";
		let r = [], i = /* @__PURE__ */ new Set([e]), a = e;
		for (let e = 0; e < ge; e++) {
			let e = await this.host.look(a).catch(() => null), o = e ? g(e.paramBag) : null;
			if (o === t) {
				let e = r.length > 0 ? `, through ${_e(r)}` : "";
				return `${this.host.nameOf(n)} already has this photo laid over it${e}: take that off first, or a photo would be drawn inside itself.`;
			}
			let s = o === null ? void 0 : this.host.photo(o);
			if (o === null || !s || i.has(o)) return null;
			i.add(o), r.push(this.host.nameOf(s)), a = o;
		}
		return null;
	}
	async choose(e) {
		let t = await this.refusal(e);
		if (t) throw Error(t);
		let n = this.host.photo(e);
		n && (this.host.setBag(x(this.host.openBag(), e, this.host.nameOf(n))), await this.host.commit(`${I}: choose photo`, this.host.nameOf(n)));
	}
	async remove() {
		this.host.setBag(S()), await this.host.commit(`${I}: remove`, "Overlay removed");
	}
	noteRemoved(e) {
		for (let t of e) this.goneNames.set(t.id, this.host.nameOf(t));
	}
	status(e) {
		let t = g(e);
		if (t === null) return { kind: "none" };
		let n = this.host.photo(t);
		return n ? {
			kind: this.failures.has(t) ? "failed" : "ready",
			id: t,
			name: this.host.nameOf(n)
		} : {
			kind: "missing",
			id: t,
			name: this.goneNames.get(t) ?? _(e) ?? t
		};
	}
	dispose() {
		this.clearShown(), this.listeners.clear(), this.failures.clear(), this.drawnAspects.clear(), this.rendering.clear(), this.goneNames.clear();
	}
}, L, R;
function ye(e) {
	R = e, L = e.react;
}
//#endregion
//#region src/store.ts
var z = null, B = null;
function be(e) {
	B = e, z = R.stores.create()((e) => ({
		panels: 0,
		tick: 0,
		panelShown: (t) => e((e) => ({ panels: Math.max(0, e.panels + (t ? 1 : -1)) })),
		bump: () => e((e) => ({ tick: e.tick + 1 }))
	}));
}
function xe() {
	B = null, z = null;
}
function V() {
	if (!z) throw Error("Composite's store is used before activate()");
	return z;
}
function H() {
	if (!B) throw Error("Composite is used before activate()");
	return B;
}
//#endregion
//#region src/edit.ts
var U = () => R.stores.useDevelopStore.getState();
function W() {
	return v(U().paramBag);
}
function G(e) {
	U().setDynParams({ [l.place]: {
		...W(),
		...e
	} });
}
function Se(e) {
	U().setDynParams(e);
}
function K(e, t) {
	U().commitEdit(`${I}: ${e}`, { detail: t });
}
function q(e) {
	let t = W();
	if (e === "move") return `Centre ${Math.round(t.x * 100)}%, ${Math.round(t.y * 100)}%`;
	if (e === "size") return `Size ${t.scale}`;
	if (e === "rotate") return `Rotation ${t.angle}`;
}
async function Ce(e) {
	await H().choose(e).catch((e) => {
		R.ui.notify({
			message: e instanceof Error ? e.message : String(e),
			tone: "warning"
		});
	});
}
//#endregion
//#region src/Handles.tsx
var we = 24, Te = [
	"crop-resize-nwse",
	"crop-resize-nesw",
	"crop-resize-nwse",
	"crop-resize-nesw"
], Ee = {
	move: "move",
	size: "size",
	rotate: "rotate"
}, De = (e) => Math.min(d.centre.max, Math.max(d.centre.min, e)), Oe = {
	overlay: ke,
	zoomable: !0
};
function ke() {
	let e = R.develop.useDevelopOverlay(), t = R.stores.useDevelopStore((e) => e.paramBag), n = R.stores.useDevelopStore((e) => e.photoId);
	R.stores.useDevelopStore((e) => e.params);
	let r = L.useRef(null), i = L.useRef(null), [, a] = L.useState(0), o = () => {
		let e = i.current;
		e && (i.current = null, a((e) => e + 1), e.label && K(e.label, q(e.label)));
	};
	L.useEffect(() => o, [n]), L.useEffect(() => () => o(), []);
	let { toScreen: s, toImage: c, radiusToImage: l } = e, u = g(t), d = H().openFrame();
	if (!s || !c || !l || !n || !u || !d) return null;
	let f = H().overlayAspect(u) ?? 1, p = W(), m = (e) => {
		if (!r.current) return null;
		let t = R.develop.framePoint(r.current, e.clientX, e.clientY);
		return te(d, c(t.x, t.y));
	}, h = (e) => (t) => {
		if (t.button !== 0) return;
		let n = m(t);
		n && (t.preventDefault(), t.stopPropagation(), t.currentTarget.setPointerCapture(t.pointerId), i.current = {
			kind: e,
			pointerId: t.pointerId,
			start: n,
			place: W(),
			label: null
		}, a((e) => e + 1));
	}, _ = (e) => {
		let t = i.current;
		if (!t || t.pointerId !== e.pointerId || e.buttons === 0) return;
		let n = m(e);
		if (!n || t.label === null && n.x === t.start.x && n.y === t.start.y) return;
		let r = {
			x: t.place.x,
			y: t.place.y
		};
		t.kind === "move" ? G({
			x: De(t.place.x + n.x - t.start.x),
			y: De(t.place.y + n.y - t.start.y)
		}) : t.kind === "size" ? G({ scale: ae(t.place, r, t.start, n, d.aspect) }) : G({ angle: oe(t.place, r, t.start, n, d.aspect) }), t.label = Ee[t.kind];
	}, v = (e) => {
		let t = i.current;
		t && t.pointerId === e.pointerId && (e.currentTarget.hasPointerCapture(e.pointerId) && e.currentTarget.releasePointerCapture(e.pointerId), o());
	}, y = {
		onPointerMove: _,
		onPointerUp: v,
		onPointerCancel: v,
		onLostPointerCapture: v
	}, b = i.current, x = k(p, d), [S, C, w, T] = re(x, d.photoAspect, f).map((e) => s(e.x, e.y)), ee = {
		x: (S.x + C.x) / 2,
		y: (S.y + C.y) / 2
	}, E = ie(x, d.photoAspect, f, l(we)), D = s(E.x, E.y), { HandleDot: O, HandleLine: A } = R.develop, j = [
		S,
		C,
		w,
		T
	];
	return /* @__PURE__ */ L.createElement("div", {
		ref: r,
		style: {
			position: "absolute",
			inset: 0,
			overflow: "hidden"
		}
	}, /* @__PURE__ */ L.createElement("div", {
		"data-cm-surface": "",
		style: {
			position: "absolute",
			inset: 0,
			cursor: R.cursors.resolve("crop-move"),
			touchAction: "none"
		},
		onPointerDown: h("move"),
		...y
	}), /* @__PURE__ */ L.createElement("svg", {
		width: "100%",
		height: "100%",
		style: {
			position: "absolute",
			inset: 0,
			overflow: "visible",
			pointerEvents: "none"
		}
	}, j.map((e, t) => /* @__PURE__ */ L.createElement(A, {
		key: `edge${t}`,
		from: e,
		to: j[(t + 1) % 4],
		hot: b?.kind === "move"
	})), /* @__PURE__ */ L.createElement(A, {
		from: ee,
		to: D,
		hot: b?.kind === "rotate"
	}), j.map((e, t) => /* @__PURE__ */ L.createElement(O, {
		key: `corner${t}`,
		"data-cm-corner": t,
		at: e,
		cursor: Te[t],
		hot: b?.kind === "size",
		title: "Drag to size the photo laid over this one",
		onPointerDown: h("size"),
		...y
	})), /* @__PURE__ */ L.createElement(O, {
		"data-cm-rotate": "",
		at: D,
		cursor: "crop-rotate",
		hot: b?.kind === "rotate",
		title: "Drag to turn the photo laid over this one",
		onPointerDown: h("rotate"),
		...y
	})));
}
//#endregion
//#region src/Panel.tsx
var J = {
	mode: "How the other photo's colours mix with this one's: Screen or Lighten for a double exposure, Overlay or Soft Light for a texture, Normal for a watermark",
	opacity: "How strongly the other photo shows over this one",
	maskOpacity: "How strongly the other photo shows inside this mask. Choose the photo in the Composite panel; set its opacity there to 0 to show it only in masks",
	size: "The other photo's size, in percent of the largest that fits inside this one as it is cropped. Drag a corner on the photo to change it there",
	rotation: "Turns the other photo, in degrees clockwise on this one as it is cropped. Drag the knob above it on the photo to turn it there",
	remove: "Take the other photo off this one"
};
function Ae(e) {
	switch (e.kind) {
		case "none": return "Choose a photo to lay over this one, from the photos the Library grid shows. You can also right-click a photo in the grid and choose Composite onto the open photo";
		case "ready": return `${e.name}, drawn with its own edit. Choose another photo to swap it`;
		case "failed": return `${e.name} couldn't be drawn, so nothing is drawn: its original may be offline or unreadable, or its frame too large to hold`;
		case "missing": return `${e.name} isn't in the catalogue any more, so nothing is drawn. Choose another photo, or Remove`;
	}
}
var Y = (e, t) => Number((Math.round(e / t) * t).toFixed((String(t).split(".")[1] ?? "").length)), X = (e, t) => Math.min(t.max, Math.max(t.min, e));
function je({ bag: e, set: t, done: n, opacityTip: r }) {
	let { Slider: i } = R.components, { Select: a } = R.ui, o = R.develop.blendModes.map((e, t) => ({
		value: String(t),
		label: e.label
	}));
	return /* @__PURE__ */ L.createElement(L.Fragment, null, /* @__PURE__ */ L.createElement(a, {
		value: String(b(e)),
		options: o,
		ariaLabel: "Blend mode",
		title: J.mode,
		onChange: (e) => {
			t({ [l.mode]: Number(e) }), n("blend mode");
		}
	}), /* @__PURE__ */ L.createElement(i, {
		label: "Opacity",
		title: r,
		value: y(e),
		min: d.opacity.min,
		max: d.opacity.max,
		step: d.opacity.step,
		defaultValue: 100,
		onChange: (e) => t({ [l.opacity]: X(Math.round(e), d.opacity) }),
		onCommit: () => n("opacity")
	}));
}
function Me() {
	let { Slider: e } = R.components, { Button: t, ProgressBar: n, Row: r, Select: i, Stack: a, Text: o } = R.ui, s = R.stores.useDevelopStore((e) => e.paramBag), c = R.stores.useDevelopStore((e) => e.photoId);
	R.stores.useCatalogStore((e) => e.photos);
	let l = R.catalog.useVisiblePhotos();
	V()((e) => e.tick);
	let f = R.develop.useCanvasToolHeld();
	L.useEffect(() => (V().getState().panelShown(!0), () => V().getState().panelShown(!1)), []);
	let p = H().status(s), m = p.kind === "ready" || p.kind === "failed" ? p.id : "", h = l.filter((e) => e.id !== c).map((e) => ({
		value: e.id,
		label: R.catalog.photoDisplayName(e)
	}));
	(p.kind === "ready" || p.kind === "failed") && (h.some((e) => e.value === p.id) || h.unshift({
		value: p.id,
		label: p.name
	}));
	let g = p.kind === "missing" ? `Missing: ${p.name}` : "Choose a photo", _ = W(), v = p.kind !== "none", y = (p.kind === "ready" || p.kind === "failed") && H().drawing(p.id) ? `Drawing ${p.name}` : null;
	return /* @__PURE__ */ L.createElement(a, {
		gap: 6,
		style: { padding: 12 }
	}, /* @__PURE__ */ L.createElement(i, {
		value: m,
		options: h,
		placeholder: g,
		ariaLabel: "Photo laid over this one",
		title: Ae(p),
		onChange: (e) => {
			e && Ce(e);
		}
	}), y && /* @__PURE__ */ L.createElement(a, { gap: 4 }, /* @__PURE__ */ L.createElement(o, { tone: "secondary" }, y), /* @__PURE__ */ L.createElement(n, {
		indeterminate: !0,
		label: y
	})), /* @__PURE__ */ L.createElement(r, { gap: 4 }, /* @__PURE__ */ L.createElement(t, {
		size: "sm",
		active: f,
		disabled: !v,
		title: f ? "Stop placing the other photo (Esc)" : "Show handles on the photo: drag to move the other photo, a corner to size it, the knob above it to turn it",
		onClick: () => R.develop.setCanvasTool(f ? null : Oe)
	}, f ? "Done" : "Place"), /* @__PURE__ */ L.createElement(t, {
		size: "sm",
		disabled: !v,
		title: J.remove,
		onClick: () => void H().remove()
	}, "Remove")), v && /* @__PURE__ */ L.createElement(a, { gap: 2 }, /* @__PURE__ */ L.createElement(je, {
		bag: s,
		set: Se,
		done: K,
		opacityTip: J.opacity
	}), /* @__PURE__ */ L.createElement(e, {
		label: "Size",
		title: J.size,
		value: Y(_.scale, d.scale.step),
		min: d.scale.min,
		max: d.scale.max,
		step: d.scale.step,
		defaultValue: u.scale,
		onChange: (e) => G({ scale: X(Y(e, d.scale.step), d.scale) }),
		onCommit: () => K("size", q("size"))
	}), /* @__PURE__ */ L.createElement(e, {
		label: "Rotation",
		title: J.rotation,
		value: Y(_.angle, d.angle.step),
		min: d.angle.min,
		max: d.angle.max,
		step: d.angle.step,
		defaultValue: u.angle,
		onChange: (e) => G({ angle: X(Y(e, d.angle.step), d.angle) }),
		onCommit: () => K("rotate", q("rotate"))
	})));
}
function Ne({ scope: e }) {
	let { Stack: t } = R.ui;
	return /* @__PURE__ */ L.createElement(t, { gap: 2 }, /* @__PURE__ */ L.createElement(je, {
		bag: e.getParams(),
		set: (t) => e.setParams(t),
		done: (t) => e.commit(`${I}: ${t}`),
		opacityTip: J.maskOpacity
	}));
}
function Pe() {
	let e = R.develop.useParamScope();
	return e.maskId === null ? /* @__PURE__ */ L.createElement(Me, null) : /* @__PURE__ */ L.createElement(Ne, { scope: e });
}
//#endregion
//#region src/glsl.ts
var Fe = "\nvec3 cmComposite(vec3 c, vec3 o, int m, float a) {\n  if (a <= 0.0) return c;\n  return mix(c, slBlend(m, clamp(c, 0.0, 1.0), o), a);\n}\nbool cmOverlayOk() {\n  vec4 t = texelFetch(overlay, ivec2(0), 0);\n  return t.a > 0.3 && t.a < 0.7 && t.r > 0.9 && t.g < 0.1;\n}\nbool cmPlaceOk() {\n  if (textureSize(place, 0).x < 3) return false;\n  float a = texelFetch(place, ivec2(1, 0), 0).a;\n  return a > 0.3 && a < 0.7;\n}\nvec4 cmOverlayAt(vec2 uv) {\n  vec4 p0 = texelFetch(place, ivec2(0, 0), 0);\n  vec4 p1 = texelFetch(place, ivec2(1, 0), 0);\n  vec2 centre = vec2(p0.x + p0.y / 1024.0, p0.z + p0.w / 1024.0);\n  float aspect = max(p1.z, 1e-3);\n  float frameAspect = max(texelFetch(place, ivec2(2, 0), 0).x, 1e-3);\n  ivec2 ts = textureSize(overlay, 0);\n  float oa = float(ts.x) / float(max(ts.y - 1, 1));\n  float h = min(1.0, frameAspect / oa) * p1.x;\n  vec2 size = vec2(h * oa, h);\n  float ang = p1.y * 6.28318530718;\n  vec2 d = vec2((uv.x - centre.x) * aspect, uv.y - centre.y);\n  vec2 q = vec2(cos(ang) * d.x + sin(ang) * d.y, -sin(ang) * d.x + cos(ang) * d.y);\n  vec2 o = q / max(size, vec2(1e-6)) + 0.5;\n  if (o.x < 0.0 || o.x > 1.0 || o.y < 0.0 || o.y > 1.0) return vec4(0.0);\n  float hh = float(ts.y);\n  float tv = clamp((1.0 + o.y * (hh - 1.0)) / hh, 1.5 / hh, 1.0 - 0.5 / hh);\n  return vec4(textureLod(overlay, vec2(o.x, tv), 0.0).rgb, 1.0);\n}\n", Ie = "\nif (opacity > 0.0 && cmPlaceOk() && cmOverlayOk()) {\n  vec4 cmO = cmOverlayAt(srcUv);\n  c = cmComposite(c, cmO.rgb, mode, cmO.a * opacity / 100.0);\n}\n";
//#endregion
//#region src/stage.ts
function Le(e) {
	return {
		id: t,
		name: "Composite",
		phase: "effects",
		space: { encoding: "perceptual" },
		glsl: Ie,
		helpers: Fe,
		uniforms: [{
			key: "opacity",
			glslType: "float",
			default: 0,
			range: {
				min: d.opacity.min,
				max: d.opacity.max,
				step: d.opacity.step
			},
			label: "Composite opacity"
		}, {
			key: "mode",
			glslType: "int",
			default: 0,
			range: {
				min: 0,
				max: 15,
				step: 1
			},
			label: "Composite blend mode",
			display: { options: [...e] }
		}],
		textures: [{
			key: i,
			kind: "dynamic"
		}, {
			key: a,
			kind: "dynamic",
			perPhoto: !0,
			format: "rgba16f"
		}],
		mask: { maskable: !0 },
		dormantWhen: { opacity: 0 },
		presetScope: "per-image",
		dataKeys: [
			i,
			o,
			s
		]
	};
}
//#endregion
//#region src/index.tsx
var Z = null, Q = null, $ = [];
function Re(e) {
	let t = new OffscreenCanvas(e.width, e.height).getContext("2d");
	return t ? (t.drawImage(e, 0, 0), t.getImageData(0, 0, e.width, e.height)) : null;
}
function ze(e) {
	let n = () => e.stores.useDevelopStore.getState();
	return {
		photo: (t) => e.stores.useCatalogStore.getState().photos.find((e) => e.id === t),
		nameOf: (t) => e.catalog.photoDisplayName(t),
		openPhotoId: () => n().photoId,
		openBag: () => n().paramBag,
		openParams: () => n().params,
		openAspect: () => {
			let { width: e, height: t } = n().sourceSize;
			return e > 0 && t > 0 ? e / t : null;
		},
		geometry: (t, n) => e.develop.geometry(t, n),
		viewEdge: () => e.stores.useSettings.getState().developMaxEdge,
		setBag: (e) => n().setDynParams(e),
		commit: (e, t) => n().commitEdit(e, { detail: t }),
		look: (t) => e.catalog.getLook(t),
		renderFrame: async (t, n, r, i) => {
			let a = await e.develop.renderPhotoFrame(t, n, r, { maxEdge: i });
			if (!a) return null;
			try {
				return Re(a);
			} finally {
				a.close();
			}
		},
		setPlaceTexture: (n, r) => e.setStageTexture(t, a, r, n)
	};
}
function Be() {
	let e = Z?.stores.useDevelopStore.getState();
	e && (e.setDynParams(S()), e.commitEdit("Composite reset", { detail: "All settings" }));
}
function Ve(e) {
	ye(e), Z = e, Q?.dispose();
	let o = new ve(ze(e));
	Q = o, be(o), e.registerProcessingStage(Le(e.develop.blendModes.map((e) => e.label))), e.setStageTextureProvider(t, i, o.provideOverlay, { exportCopies: !0 }), e.setStageTextureProvider(t, a, o.providePlace), e.registerPanel({
		id: n,
		title: "Composite",
		component: Pe,
		defaultDock: {
			module: "develop",
			direction: "right",
			width: 268
		},
		modules: ["develop"],
		onReset: Be,
		mask: {
			component: Pe,
			owns: [l.opacity, l.mode]
		}
	}), e.registerGridMenuItem({
		id: r,
		label: "Composite onto the open photo",
		enabled: (t) => {
			let n = e.stores.useDevelopStore.getState().photoId;
			return t.length === 1 && n !== null && t[0] !== n;
		},
		onClick: (e) => {
			e.length === 1 && Ce(e[0]);
		}
	});
	let s = (e, t) => e.photoId !== t.photoId || e.paramBag !== t.paramBag || e.params !== t.params || e.sourceSize !== t.sourceSize;
	for (let e of $) e();
	$ = [
		e.stores.useDevelopStore.subscribe((e, t) => {
			s(e, t) && o.syncOpen();
		}),
		e.events.onBroadcast((n) => {
			let r = n.type === "edit-update" ? n.payload.photoId : null;
			r && (e.dropStageTextureVariants(t, i, r), r !== e.stores.useDevelopStore.getState().photoId && e.dropStageTextureVariants(t, a, r));
		}),
		e.stores.useCatalogStore.subscribe((n, r) => {
			if (n.photos === r.photos) return;
			let a = new Set(n.photos.map((e) => e.id)), s = r.photos.filter((e) => !a.has(e.id));
			o.noteRemoved(s);
			for (let n of s) e.dropStageTextureVariants(t, i, n.id);
		}),
		o.onChange(() => V().getState().bump()),
		V().subscribe((t, n) => {
			t.panels === 0 && n.panels > 0 && e.develop.setCanvasTool(null);
		})
	], o.syncOpen();
}
function He() {
	if (Z) {
		Z = null;
		for (let e of $) e();
		$ = [], Q?.dispose(), Q = null, xe();
	}
}
//#endregion
export { Ve as activate, He as deactivate, ze as hostFor };

//# sourceMappingURL=index.js.map